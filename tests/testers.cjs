/* eslint-disable @typescript-eslint/no-require-imports -- Standalone route test with stand-ins for accounts and storage. */
const { test } = require("node:test");
const assert = require("node:assert/strict");
const ts = require("typescript"),
  fs = require("node:fs");
Object.assign(process.env, {
  NODE_ENV: "production",
  AYAALE_KEY: "test-key",
  AYAALE_SUPER_ADMIN: "0".repeat(64),
  NEXT_PUBLIC_SUPABASE_URL: "https://auth.invalid",
  SUPABASE_SECRET_KEY: "test",
});
// Only looked up by name: the real one needs a browser page.
require.extensions[".tsx"] = () => {};
require.extensions[".ts"] = (m, f) =>
  m._compile(
    ts.transpile(fs.readFileSync(f, "utf8"), {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    }),
    f,
  );
const jar = new Map();
const mock = (name, exports) => {
  require.cache[require.resolve(name)] = { exports, loaded: true };
};
mock("next/headers", {
  cookies: async () => ({ get: (k) => (jar.has(k) ? { value: jar.get(k) } : undefined) }),
});
mock("next/server", {
  after: () => {},
  NextResponse: class extends Response {
    cookies = { set: (k, v) => jar.set(k, v), delete: (k) => jar.delete(k) };
  },
});
mock("../app/card.tsx", { kinds: ["Stays", "Dining", "Day Outs"], price: (h) => h.rate });
// A small stand-in for the live site's storage.
let locked = true,
  next = 1;
const users = new Map(),
  tables = { ayaale_hotel_accounts: [], ayaale_hotel_profiles: [], ayaale_offer_store: [] };
const real = {
  id: "00000000-0000-4000-8000-000000000000",
  email: "real@hotel.example",
  password: "guessed",
};
users.set(real.id, real);
global.fetch = async (address, { method = "GET", body } = {}) => {
  const url = new URL(address),
    data = body && JSON.parse(body);
  const shown = ({ password, ...u }) => (void password, u);
  if (url.pathname.includes("ayaale_access_settings"))
    return Response.json([{ id: 1, locked, digest: null, revision: "r" }]);
  if (url.pathname === "/auth/v1/token") {
    const u = [...users.values()].find((u) => u.email === data.email);
    if (!u || u.password !== data.password || Date.parse(u.banned_until ?? "") > Date.now())
      return Response.json({}, { status: 400 });
    return Response.json({ user: shown(u) });
  }
  if (url.pathname.startsWith("/auth/v1/admin/users")) {
    const id = url.pathname.split("/")[5];
    if (method === "POST") {
      const u = { id: "11111111-1111-4111-8111-" + String(next++).padStart(12, "0"), ...data };
      users.set(u.id, u);
      return Response.json(shown(u));
    }
    if (!id) return Response.json({ users: [...users.values()].map(shown) });
    if (!users.has(id)) return Response.json({}, { status: 404 });
    if (method === "DELETE") return (users.delete(id), Response.json({}));
    if (method === "PUT") {
      // As the real service does, new account data is added to what is there.
      const { ban_duration: ban, app_metadata: marks, ...rest } = data;
      Object.assign(users.get(id), rest);
      if (marks) users.get(id).app_metadata = { ...users.get(id).app_metadata, ...marks };
      if (ban) users.get(id).banned_until = ban === "none" ? undefined : "2099-01-01T00:00:00Z";
    }
    return Response.json(shown(users.get(id)));
  }
  const table = url.pathname.split("/").at(-1);
  assert(tables[table], "unexpected request " + address);
  const match = [...url.searchParams].filter(([, v]) => v.startsWith("eq."));
  const fits = (row) => match.every(([k, v]) => String(row[k]) === v.slice(3));
  const found = tables[table].filter(fits);
  if (method === "DELETE") tables[table] = tables[table].filter((r) => !fits(r));
  if (method === "POST") {
    const known = tables[table].find((r) => r.id === data.id);
    if (known) Object.assign(known, data);
    else tables[table].push({ approved: false, created_at: "2026-12-31", ...data });
    return Response.json([data]);
  }
  return Response.json(found);
};
const gate = require("../app/gate.ts");
const session = require("../app/account/session.ts");
const store = require("../app/api/testers/store.ts");
const { GET, POST } = require("../app/api/testers/route.ts");
const auth = require("../app/account/auth/route.ts");
const { publicOffers } = require("../app/api/offers/store.ts");
const { termsError } = require("../app/offer-terms.ts");
const { cleanSold } = require("../app/offer-sold.ts");
const { citiesFor } = require("../app/offer-locations.ts");
const { testOffers } = require("../app/api/testers/offers.ts");

const asAdmin = async (work) => {
  const keep = new Map(jar);
  jar.clear();
  jar.set("ayaale-admin", gate.token("super", "", Date.now() + 60000));
  const result = await work();
  jar.clear();
  for (const [k, v] of keep) jar.set(k, v);
  return result;
};
const send = (body, status = 200) =>
  asAdmin(async () => {
    const r = await POST(
      new Request("https://ayaale.com/api/testers", {
        method: "POST",
        headers: {
          origin: "https://ayaale.com",
          host: "ayaale.com",
          "content-type": "application/json",
        },
        body: JSON.stringify(body),
      }),
    );
    assert.equal(r.status, status);
    return r.json();
  });
const signIn = async (username, password) => {
  jar.clear();
  const r = await auth.POST(
    new Request("https://ayaale.com/account/auth", {
      method: "POST",
      headers: { origin: "https://ayaale.com", host: "ayaale.com" },
      body: new URLSearchParams({ provider: "test", username, password }),
    }),
  );
  return r.headers.get("location");
};
const open = async () => gate.allowed(await gate.settings());
// Answers are kept for a few seconds, so move on in time.
const later = () => {
  const now = Date.now;
  const ahead = now() + 6000;
  Date.now = () => ahead + (now() % 1000);
  return () => (Date.now = now);
};

test("test logins open the locked site, and nothing else", async () => {
  assert.equal((await GET()).status, 403, "only a super admin sees the logins");
  const hotel = (await send({ action: "create", name: "Nimal's Inn", role: "hotel" })).login;
  const guest = (await send({ action: "create", name: "Sara", role: "traveller" })).login;
  await send({ action: "create", name: " ", role: "hotel" }, 400);
  await send({ action: "create", name: "X", role: "super" }, 400);
  assert.match(hotel.password, /^\w{4}-\w{4}-\w{4}$/);
  assert(!JSON.stringify(await asAdmin(async () => (await GET()).json())).includes(hotel.password));

  assert.equal(await open(), false);
  assert.equal(await signIn(hotel.username, "wrong"), "/account?test=1&status=login");
  assert.equal(await open(), false);
  assert.equal(await signIn(guest.username, guest.password), "/");
  assert.equal(await open(), true, "no PIN needed");
  assert.deepEqual(await session.member(), { role: "traveller", value: guest.id, tester: true });
  assert.equal(await gate.hotelAccount(), null);
  assert.equal(await gate.session("super"), false);
  assert.equal(await signIn(hotel.username, hotel.password), "/admin");
  assert.equal(await gate.hotelAccount(), hotel.id);

  // Saved offers live with the login, and leave everything else about it alone.
  const saved = require("../app/api/saved/route.ts");
  const save = (body) =>
    saved.PUT(
      new Request("https://ayaale.com/api/saved", {
        method: "PUT",
        headers: {
          origin: "https://ayaale.com",
          host: "ayaale.com",
          "content-type": "application/json",
        },
        body: JSON.stringify(body),
      }),
    );
  assert.equal((await save({ account: hotel.id, ids: ["a", "b", "a"] })).status, 200);
  const list = await (await saved.GET()).json();
  assert.deepEqual(list.ids, ["a", "b"]);
  assert.equal(
    list.details.name,
    require("../app/first-name.ts").firstName(hotel.name),
    "what to call them",
  );
  assert.equal((await save({ account: guest.id, ids: [] })).status, 409, "not someone else's");
  assert.equal((await save({ account: hotel.id, ids: ["<x>"] })).status, 400);
  assert.equal((await store.findTester(hotel.id)).role, "hotel");

  // Turning a login off ends its session too.
  await send({ action: "off", id: hotel.id });
  assert.equal(await session.member(), null);
  assert.equal(await signIn(hotel.username, hotel.password), "/account?test=1&status=login");
  await send({ action: "on", id: hotel.id });
  const { login } = await send({ action: "password", id: hotel.id });
  assert.equal(await signIn(hotel.username, hotel.password), "/account?test=1&status=login");
  assert.equal(await signIn(hotel.username, login.password), "/admin");

  // A real account can't be signed in to, changed or removed from here.
  assert.equal(await store.checkTester("real", "guessed"), null);
  for (const action of ["off", "password", "remove", "offers"])
    await send({ action, id: real.id }, 404);

  // Offers are seen while the site is locked, and gone when it opens.
  await send({ action: "offers", id: hotel.id, phone: "12" }, 400);
  const added = await send({ action: "offers", id: hotel.id, phone: "071 234 5678" });
  assert.equal(added.testers.find((t) => t.id === hotel.id).offers, 16);
  assert.equal((await publicOffers()).length, 13, "not the paused, ended or later ones");
  const back = later();
  locked = false;
  assert.equal((await publicOffers()).length, 0);
  assert.equal(await session.member(), null);
  assert.equal(await signIn(hotel.username, login.password), "/account?test=1&status=closed");
  locked = true;
  back();

  await send({ action: "remove-all" });
  assert.deepEqual([...users.keys()], [real.id], "real accounts stay");
  assert.equal(tables.ayaale_offer_store.length + tables.ayaale_hotel_accounts.length, 0);
});

test("the ready-made offers follow the same rules as a hotel's own", () => {
  const list = testOffers("t", undefined);
  assert.equal(new Set(list.map((h) => h.id)).size, 16);
  for (const h of list) {
    assert(citiesFor(h.district).includes(h.city), h.city);
    assert.equal(termsError(h.terms), "");
    assert.notEqual(cleanSold(h.kind, h.sold), null, h.room);
    assert(fs.existsSync("public" + new URL(h.image).pathname), h.image);
    assert(h.starts < h.expires);
    assert([h.name, h.room, h.meal].every((v) => v.length <= 100));
  }
});
