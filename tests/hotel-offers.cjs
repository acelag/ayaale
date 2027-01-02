/* eslint-disable @typescript-eslint/no-require-imports -- Standalone TypeScript route tests with a local test inventory. */
const assert = require("node:assert/strict"),
  fs = require("node:fs"),
  ts = require("typescript");
process.env.NODE_ENV = "test";
require.extensions[".ts"] = require.extensions[".tsx"] = (m, f) =>
  m._compile(
    ts.transpile(fs.readFileSync(f, "utf8"), {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.ReactJSX,
      esModuleInterop: true,
    }),
    f,
  );
let account = "hotel-one",
  admin = false,
  trying = false;
const mock = (p, exports) => {
  require.cache[require.resolve(p)] = { exports, loaded: true };
};
mock("../app/gate.ts", {
  hotelAccount: async () => account,
  session: async (r) => (r === "super" ? admin : r === "hotel" && !!account),
  allowed: async () => true,
  testing: async () => trying,
  settings: async () => ({ locked: false }),
});
const offers = require("../app/api/offers/route.ts"),
  profiles = require("../app/api/hotel-profile/route.ts");
const { save, read, ownOffer } = require("../app/api/offers/store.ts");
const hotels = require("../app/api/hotels/route.ts"),
  asking = require("../app/api/hotel-approval/route.ts"),
  accounts = require("../app/api/hotels/store.ts"),
  analytics = require("../app/api/analytics/route.ts");
const { matchesVenue } = require("../app/hotel-profile.ts");
const { offerStatus } = require("../app/offer-status.ts");
const cwd = process.cwd(),
  tmp = fs.mkdtempSync(require("node:os").tmpdir() + "/ayaale-offers-");
const req = async (fn, method = "GET", data, status = 200, query = "") => {
  const r = await fn(
    new Request("http://localhost/" + query, {
      method,
      headers: {
        host: "localhost",
        origin: "http://localhost",
        "content-type": "application/json",
      },
      body: data ? JSON.stringify(data) : undefined,
    }),
  );
  assert.equal(r.status, status, await r.clone().text());
  if (status === 200) return r.json();
};
async function test() {
  process.chdir(tmp);
  const profile = {
    name: "Test Inn",
    district: "Galle",
    city: "Bentota",
    address: "Beach Road",
    coordinates: "6.42,80.01",
    facilities: ["Parking", "Swimming pool"],
  };
  // A session that outlives its account can't save anything.
  await req(profiles.PUT, "PUT", profile, 401);
  await accounts.registerHotel(account, "inn@example.com");
  await req(profiles.PUT, "PUT", profile);
  assert.deepEqual(await req(profiles.GET), profile);
  await req(profiles.PUT, "PUT", { ...profile, coordinates: "0,0" }, 400);
  await req(profiles.PUT, "PUT", { ...profile, facilities: ["unknown"] }, 400);
  assert(!matchesVenue(profile, { ...profile, city: "Galle" }));
  // Phone numbers are optional, tidied when given, and refused when half filled in.
  const phoned = (contact) => ({ ...profile, contact });
  const kept = await req(
    profiles.PUT,
    "PUT",
    phoned({ method: "both", phone: "071 234 5678", whatsapp: "0712345679" }),
  );
  assert.deepEqual(kept.contact, {
    method: "both",
    phone: "+94712345678",
    whatsapp: "+94712345679",
  });
  assert.deepEqual((await req(profiles.GET)).contact, kept.contact);
  const half = { method: "both", phone: "0712345678", whatsapp: "" };
  await req(profiles.PUT, "PUT", phoned(half), 400);
  await req(profiles.PUT, "PUT", phoned({ method: "phone", phone: "12", whatsapp: "" }), 400);
  await req(profiles.PUT, "PUT", phoned({ method: "phone", phone: " ", whatsapp: "" }));
  assert.deepEqual(await req(profiles.GET), profile);
  const now = Date.now(),
    h = {
      id: "test",
      accountId: account,
      city: "Bentota",
      district: "Galle",
      name: "Test Inn",
      room: "Deluxe",
      meal: "Half board",
      image: "https://example.org/photo",
      category: "Beach",
      rate: 10000,
      discount: 20,
      contact: { method: "phone", phone: "+94712345678", whatsapp: "" },
      expires: now + 600000,
    };
  save([h]);
  const list = () => req(offers.GET);
  const toggle = (enabled) => ({ id: h.id, action: "toggle", enabled });
  // A new hotel can prepare offers, but nothing is public until approval.
  await accounts.registerHotel(account, "inn@example.com");
  assert.equal((await list()).length, 0);
  assert.equal((await req(offers.GET, "GET", undefined, 200, "?manage=1")).length, 1);
  // Its own hotel can preview it. Nobody else can.
  assert.equal((await ownOffer(h.id, account)).hidden, "Published");
  assert.equal(await ownOffer(h.id, "another-hotel"), null);
  assert.equal(await ownOffer(h.id, "original-hotel"), null);
  assert.equal(await ownOffer(h.id, null), null);
  account = null;
  const hit = { metric: "Offer", id: h.id, source: "Direct", device: "Small" };
  await req(analytics.POST, "POST", hit, 400);
  await req(hotels.GET, "GET", undefined, 403);
  const approval = (approved) => ({ action: "approval", id: h.accountId, approved });
  await req(hotels.POST, "POST", approval(true), 403);
  account = h.accountId;
  await req(hotels.POST, "POST", approval(true), 403);
  admin = true;
  let seen = await req(hotels.GET);
  assert.equal(seen.hotels[0].email, "inn@example.com");
  assert.equal(seen.hotels[0].name, "Test Inn");
  assert.equal(seen.offers[0].status, "Awaiting approval");
  seen = await req(hotels.POST, "POST", approval(true));
  assert.equal(seen.offers[0].status, "Published");
  assert.equal((await list()).length, 1);
  assert.equal((await ownOffer(h.id, account)).hidden, null);
  assert.equal((await ownOffer(h.id, account, h.expires)).hidden, "Expired");
  await accounts.registerHotel(account, "inn@example.com");
  assert.equal((await list()).length, 1, "signing in again keeps approval");
  await req(hotels.POST, "POST", approval(false));
  assert.equal((await list()).length, 0);
  await req(hotels.POST, "POST", approval(true));
  await req(hotels.POST, "POST", { ...approval(true), id: "../x" }, 400);
  await req(hotels.POST, "POST", { ...approval(false), id: "original-hotel" }, 400);
  // An approved hotel can't be declined. A waiting one can, and can be moved back.
  const decline = (declined) => ({ action: "decline", id: h.accountId, declined });
  await req(hotels.POST, "POST", decline(true), 409);
  seen = await req(hotels.POST, "POST", approval(false));
  assert.equal(seen.hotels[0].review.profile.address, "Beach Road");
  assert.equal(seen.hotels[0].review.offers[0].room, "Deluxe");
  assert.equal(seen.canDecline, true);
  seen = await req(hotels.POST, "POST", decline(true));
  assert.equal(seen.hotels[0].declined, true);
  assert.equal((await list()).length, 0);
  assert.equal(await accounts.registerHotel(account, "inn@example.com"), false);
  assert((await accounts.declinedHotels()).has(account), "signing in again doesn't undo it");
  seen = await req(hotels.POST, "POST", decline(false));
  assert.equal(seen.hotels[0].declined, false);
  assert.equal(seen.hotels[0].submitted, true, "moved back means waiting to be checked");
  // Turned down with a reason, a partner can change things and ask again, once at a time.
  const ask = (status = 200, account = h.accountId) =>
    req(asking.POST, "POST", { account }, status);
  await req(hotels.POST, "POST", { ...decline(true), reason: "x".repeat(501) }, 400);
  seen = await req(hotels.POST, "POST", { ...decline(true), reason: " Add your address " });
  assert.equal(seen.hotels[0].reason, "Add your address");
  assert.equal(seen.hotels[0].submitted, false);
  assert.equal(seen.emailed, false, "nothing is emailed from this computer");
  assert.equal((await accounts.hotelReviews()).get(account).reason, "Add your address");
  await ask(401, "someone-else");
  account = null;
  await ask(401);
  account = h.accountId;
  save([{ ...h, sample: true }]);
  await ask(400);
  save([h]);
  assert.deepEqual(await ask(), { submitted: true });
  seen = await req(hotels.GET);
  assert.deepEqual(
    [seen.hotels[0].submitted, seen.hotels[0].declined, seen.hotels[0].reason],
    [true, false, ""],
  );
  assert.equal(await accounts.submitHotel(account), false, "asking twice tells Ayaale once");
  seen = await req(hotels.POST, "POST", approval(true));
  assert.equal(await accounts.submitHotel(account), false, "nothing to ask once approved");
  assert.equal(seen.emailed, false, "nothing is emailed from this computer");
  assert.equal((await req(hotels.POST, "POST", approval(true))).emailed, undefined);
  assert.equal(seen.hotels[0].review, undefined);
  admin = false;
  assert.equal((await list()).length, 1);
  const uploadLogo = async (bytes, status = 200) => {
    const form = new FormData();
    form.set("profile", JSON.stringify(profile));
    form.set("logo", new File([bytes], "logo.png", { type: "image/png" }));
    const r = await profiles.PUT(
      new Request("http://localhost/api/hotel-profile", {
        method: "PUT",
        headers: { host: "localhost", origin: "http://localhost" },
        body: form,
      }),
    );
    assert.equal(r.status, status);
    if (status === 200) return (await r.json()).logo;
  };
  const sharp = require("sharp");
  const swatch = (background) =>
    sharp({ create: { width: 500, height: 300, channels: 4, background } })
      .png()
      .toBuffer();
  const original = await uploadLogo(await swatch("#117755"));
  assert.match(original, /^data:image\/webp;base64,/);
  const bytes = Buffer.from(original.split(",")[1], "base64");
  assert(bytes.length <= 8192);
  // Wide logos keep up to twice their height in width.
  const saved = await sharp(bytes).metadata();
  assert.equal(saved.height, 144);
  assert(saved.width > 144 && saved.width <= 288);
  const { createElement } = require("react");
  const { renderToStaticMarkup } = require("react-dom/server");
  const { Card } = require("../app/card.tsx");
  const card = (hotel) =>
    renderToStaticMarkup(createElement(Card, { h: hotel, now, details: true }));
  // Pages get the logo's address. The image itself is fetched once and kept.
  const logos = require("../app/api/hotel-logo/logos.ts");
  const logoRoute = require("../app/api/hotel-logo/route.ts");
  const image = (address) => logoRoute.GET(new Request("http://localhost" + address));
  const address = logos.logoAddress(original);
  assert.match(address, /^\/api\/hotel-logo\?id=[a-f0-9]{32}$/);
  const sent = await image(address);
  assert.equal(sent.headers.get("content-type"), "image/webp");
  assert.match(sent.headers.get("cache-control"), /immutable/);
  assert(Buffer.from(await sent.arrayBuffer()).equals(bytes));
  // After a restart nothing is in memory, so it comes from the saved profile.
  delete require.cache[require.resolve("../app/api/hotel-logo/logos.ts")];
  const restarted = require("../app/api/hotel-logo/logos.ts");
  const id = address.split("=")[1];
  const [first, second] = await Promise.all([restarted.logoBytes(id), restarted.logoBytes(id)]);
  assert(first.equals(bytes) && second.equals(bytes));
  assert.equal((await image("/api/hotel-logo?id=" + "0".repeat(32))).status, 404);
  assert.equal((await image("/api/hotel-logo?id=../x")).status, 404);
  const branded = card((await list())[0]);
  assert(branded.includes('src="' + address + '"'));
  assert(!branded.includes("deal-monogram"));
  assert.match(card(h), /deal-monogram[^>]*>TI</);
  assert.equal((await list())[0].logo, address);
  assert.equal(
    (await req(offers.GET, "GET", undefined, 200, "?homepage=1")).offers[0].logo,
    address,
  );
  assert.equal((await read())[0].logo, undefined);
  await uploadLogo("not an image", 400);
  assert.equal((await req(profiles.GET)).logo, original);
  const replacement = logos.logoAddress(await uploadLogo(await swatch("#BB4400")));
  assert.notEqual(replacement, address);
  await req(profiles.PUT, "PUT", profile);
  assert.equal((await list())[0].logo, replacement);
  admin = true;
  const overview = await req(hotels.GET);
  assert.equal(overview.hotels[0].logo, replacement);
  assert.equal(overview.offers[0].logo, replacement);
  admin = false;
  // The profile pin is used only for the hotel's own matching venue.
  assert.equal((await list())[0].coordinates, profile.coordinates);
  assert.equal((await list())[0].accountId, undefined);
  save([{ ...h, coordinates: "6.5,80.1" }]);
  assert.equal((await list())[0].coordinates, "6.5,80.1");
  assert.equal((await list())[0].logo, replacement);
  save([{ ...h, name: "Another venue" }]);
  assert.equal((await list())[0].coordinates, undefined);
  assert.equal((await list())[0].logo, undefined);
  await req(profiles.PUT, "PUT", { ...profile, removeLogo: true });
  assert.equal((await req(profiles.GET)).logo, undefined);
  save([h]);
  await req(offers.POST, "POST", toggle(false));
  assert.equal((await list()).length, 0);
  account = "another-hotel";
  assert.equal(await req(profiles.GET), null);
  await req(offers.POST, "POST", toggle(true), 403);
  account = h.accountId;
  await req(offers.POST, "POST", toggle(true));
  assert.equal((await list()).length, 1);
  const terms = {
    min: 2,
    max: 8,
    capacity: 3,
    excluded: "2031-01-12",
    weekdays: [2],
    extra: 800,
    conditions: "Reserve in advance",
  };
  await req(offers.POST, "POST", { ...h, terms: { min: 8, max: 2 } }, 400);
  await req(offers.POST, "POST", { ...h, terms: { excluded: "2031-02-30" } }, 400);
  await req(offers.POST, "POST", { ...h, terms });
  assert.deepEqual((await list())[0].terms, terms);
  await req(offers.POST, "POST", { ...h, starts: h.expires }, 400);
  await req(offers.POST, "POST", { ...h, starts: now + 300000 });
  assert.equal((await list()).length, 0);
  assert.equal(offerStatus({ ...h, starts: now }, now), "Published");
  assert.equal(offerStatus(h, h.expires), "Expired");
  save([{ ...h, expires: now - 100 }]);
  // Someone's trip keeps the photo of an offer that has ended, but not of one that is hidden.
  const pictures = () => req(offers.GET, "GET", undefined, 200, "?pictures=x," + h.id);
  const approvedBefore = (await accounts.hotelAccounts()).find(
    (a) => a.id === h.accountId,
  ).approved;
  await accounts.setApproval(h.accountId, true);
  assert.deepEqual(await pictures(), { [h.id]: h.image });
  save([{ ...h, expires: now - 100, enabled: false }]);
  assert.deepEqual(await pictures(), {});
  save([{ ...h, expires: now - 100 }]);
  await accounts.setApproval(h.accountId, false);
  assert.deepEqual(await pictures(), {});
  await accounts.setApproval(h.accountId, approvedBefore);
  assert.equal((await list()).length, 0);
  await req(offers.POST, "POST", toggle(true), 400);
  const [expired] = await req(offers.GET, "GET", undefined, 200, "?manage=1");
  assert.equal(expired.id, h.id);
  await req(offers.POST, "POST", { ...expired, expires: h.expires, enabled: true });
  const live = await list();
  assert.equal(live.length, 1);
  assert.equal(live[0].id, h.id);
  assert.equal(live[0].image, h.image);
  // A sample never gives out a number, though its hotel still sees what was saved.
  save([{ ...h, sample: true }]);
  assert.equal((await list())[0].contact, undefined);
  assert.equal((await ownOffer(h.id, account)).h.contact.phone, h.contact.phone);
  assert(!card({ ...h, sample: true }).includes("tel:") && card(h).includes("tel:"));
  save([h]);
  // A form opened before someone else's change can't undo it, and gets the newest version.
  const managed = async (query = "?manage=1") => req(offers.GET, "GET", undefined, 200, query);
  const [opened] = await managed();
  await req(offers.POST, "POST", toggle(false));
  await req(offers.POST, "POST", { ...opened, rate: 9000 }, 409);
  assert.equal((await read())[0].enabled, false);
  const [newest] = await managed();
  assert.notEqual(newest.version, opened.version);
  await req(offers.POST, "POST", { ...newest, rate: 9000, enabled: true });
  assert.equal((await read())[0].rate, 9000);
  assert.equal((await read())[0].version, undefined, "worked out, never stored");
  assert.equal((await list())[0].version, undefined);
  // An exact offer price is kept, and sets the percentage whatever the page sent.
  const exact = { ...h, rate: 32000, deal: 25000, discount: 90 };
  await req(offers.POST, "POST", exact);
  assert.deepEqual([(await list())[0].deal, (await list())[0].discount], [25000, 21]);
  assert(card((await list())[0]).includes("25,000"));
  await req(offers.POST, "POST", { ...exact, deal: 32000 }, 400);
  await req(offers.POST, "POST", { ...exact, deal: 100.5 }, 400);
  await req(offers.POST, "POST", h);
  assert.equal((await read())[0].deal, undefined);
  // A page left open can't save into another hotel that has signed in since.
  await req(offers.POST, "POST", { ...h, id: "", account: "someone-else" }, 401);
  await req(offers.GET, "GET", undefined, 401, "?manage=1&account=someone-else");
  assert.equal((await managed("?manage=1&account=" + account)).length, 1);
  account = null;
  await req(offers.POST, "POST", h, 401);
  account = h.accountId;
  // A new hotel name reaches its own matching offers, only when asked.
  save([
    { ...h, coordinates: "6.5,80.1" },
    { ...h, id: "venue", name: "Another venue" },
    { ...h, id: "theirs", accountId: "someone-else" },
  ]);
  const names = async () => (await read()).map((o) => o.name + ", " + o.city);
  await req(profiles.PUT, "PUT", { ...profile, name: "New Inn" });
  assert.equal((await names())[0], "Test Inn, Bentota");
  await req(profiles.PUT, "PUT", profile);
  await req(profiles.PUT, "PUT", { ...profile, name: "New Inn", updateOffers: true });
  assert.deepEqual(await names(), [
    "New Inn, Bentota",
    "Another venue, Bentota",
    "Test Inn, Bentota",
  ]);
  assert.equal((await read())[0].coordinates, "6.5,80.1");
  await req(profiles.PUT, "PUT", { ...profile, city: "Galle", updateOffers: true });
  assert.equal((await names())[0], "Test Inn, Galle");
  assert.equal((await read())[0].coordinates, undefined, "no pin left in the old town");
  await req(profiles.PUT, "PUT", profile);
  save([h]);
  // Whole villas and packages, and offers made by a tester.
  const sold = { by: "package", guests: 10, nights: 1 };
  await req(offers.POST, "POST", { ...h, sold: { ...sold, guests: 0 } }, 400);
  await req(offers.POST, "POST", { ...h, sold });
  assert.deepEqual((await list())[0].sold, sold);
  await req(offers.POST, "POST", { ...h, category: "" }, 400);
  await req(offers.POST, "POST", { ...h, test: true });
  assert.equal((await list())[0].test, undefined, "only a tester's login marks an offer");
  trying = true;
  await req(offers.POST, "POST", h);
  trying = false;
  await req(offers.POST, "POST", h);
  assert.equal((await list())[0].test, true, "and the mark stays");
  save([h]);
  // A copied offer gets its own photo. Nobody can copy another hotel's.
  const coverId = "11111111-1111-4111-8111-111111111111";
  const cover = "/api/offers?cover=" + coverId;
  fs.mkdirSync(".stayday/covers", { recursive: true });
  fs.writeFileSync(".stayday/covers/" + coverId + ".webp", "photo");
  save([{ ...h, image: cover }]);
  const [twin] = await req(offers.POST, "POST", { ...h, id: "", image: cover });
  assert.match(twin.image, /^\/api\/offers\?cover=/);
  assert.notEqual(twin.image, cover);
  await req(offers.POST, "POST", { ...h, image: cover, remove: true });
  assert.equal(
    fs.readFileSync(".stayday/covers/" + twin.image.slice(18) + ".webp", "utf8"),
    "photo",
  );
  account = "another-hotel";
  await accounts.registerHotel(account, "another@example.com");
  await req(offers.POST, "POST", { ...h, id: "", image: twin.image }, 400);
  account = h.accountId;
  save([h]);
  save([...(await read()), { ...h, id: "unlisted", accountId: "unlisted-hotel" }]);
  // A Super Admin can remove a hotel with its offers and profile, and leaves others alone.
  const gone = { action: "remove-hotel", id: "leaving-hotel" };
  await accounts.registerHotel(gone.id, "leaving@example.com");
  await accounts.registerHotel("trying-hotel", "inn-1234@testers.ayaale.com");
  account = gone.id;
  await req(profiles.PUT, "PUT", profile);
  account = h.accountId;
  save([...(await read()), { ...h, id: "leaving", accountId: gone.id }]);
  const before = (await read()).length;
  await req(hotels.POST, "POST", gone, 403);
  admin = true;
  await req(hotels.POST, "POST", { ...gone, id: "original-hotel" }, 400);
  await req(hotels.POST, "POST", { ...gone, id: "trying-hotel" }, 409);
  assert((await req(hotels.GET)).hotels.find((x) => x.id === "trying-hotel").tester);
  const left = await req(hotels.POST, "POST", gone);
  assert(!left.hotels.some((x) => x.id === gone.id));
  assert(left.hotels.some((x) => x.id === h.accountId));
  assert.equal((await read()).length, before - 1);
  admin = false;
  account = gone.id;
  assert.equal(await req(profiles.GET), null);
  await req(offers.POST, "POST", { ...h, id: "" }, 403);
  assert.equal(await accounts.registerHotel(gone.id, "leaving@example.com"), true);
  await accounts.removeHotel(gone.id);
  await accounts.removeHotel("trying-hotel");
  account = h.accountId;
  const remove = { action: "remove-offer", id: h.id };
  await req(hotels.POST, "POST", remove, 403);
  admin = true;
  assert((await req(hotels.GET)).hotels.some((x) => x.id === "unlisted-hotel" && !x.approved));
  assert.deepEqual(
    (await req(hotels.POST, "POST", remove)).offers.map((x) => x.id),
    ["unlisted"],
  );
  await req(hotels.POST, "POST", remove, 409);
  admin = false;
  assert.equal((await list()).length, 0);
  account = null;
  await req(profiles.GET, "GET", undefined, 401);
  console.log(
    "Passed hotel approval, admin removal, profile persistence, validation, owner isolation, pause, schedule, expiry, and same-link republishing.",
  );
}
test().finally(() => {
  process.chdir(cwd);
  fs.rmSync(tmp, { recursive: true, force: true });
});
