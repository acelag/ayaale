/* eslint-disable @typescript-eslint/no-require-imports -- Run standalone against the TypeScript module. */
const assert = require("node:assert/strict");
const ts = require("typescript"),
  fs = require("node:fs");
require.extensions[".ts"] = require.extensions[".tsx"] = (m, f) =>
  m._compile(
    ts.transpile(fs.readFileSync(f, "utf8"), {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.ReactJSX,
    }),
    f,
  );
require.cache[require.resolve("../app/card.tsx")] = {
  loaded: true,
  exports: { price: (h) => h.rate, money: String },
};
const { searchMap } = require("../app/map/search.ts");
let admin = false;
require.cache[require.resolve("../app/gate.ts")] = {
  loaded: true,
  exports: { session: async () => admin, settings: async () => ({}), allowed: async () => true },
};
require.cache[require.resolve("../app/api/offers/compress.ts")] = { loaded: true, exports: {} };
const { GET, POST } = require("../app/api/places/route.ts");
const { places } = require("../app/map/store.ts");
const { kandy } = require("../app/map/kandy.ts");
const { buildCatalogue } = require("../app/map/catalogue.ts");
const { visitFits, visitorFee, readVisit } = require("../app/map/visit.ts");
const { foundation, generateDay } = require("../app/trips/discovery.ts");
const url = "http://localhost/api/places";
const get = (q) => GET(new Request(url + "?" + q));
const save = (p, patch) => {
  const body = new FormData();
  for (const key of [
    "id",
    "revision",
    "area",
    "town",
    "district",
    "category",
    "lat",
    "lng",
    "name",
  ])
    body.set(key, p[key]);
  for (const [key, value] of Object.entries(patch)) body.set(key, value);
  return POST(
    new Request(url, {
      method: "POST",
      body,
      headers: { origin: "http://localhost", host: "localhost" },
    }),
  );
};
const { reviewState, duplicate, matchesStatus } = require("../app/map/place-review.ts");
const batch = (csv, confirm) => {
  const body = new FormData();
  body.set("batch", csv === null ? "nsdi" : "csv");
  if (csv !== null) body.set("csv", csv);
  if (confirm) body.set("confirm", confirm);
  return POST(
    new Request(url, {
      method: "POST",
      body,
      headers: { origin: "http://localhost", host: "localhost" },
    }),
  );
};
const { zooDetails, zooSource, suggestedDetails } = require("../app/api/places/details/lookup.ts");
const { POST: lookup } = require("../app/api/places/details/route.ts");
async function test() {
  const info = zooSource("Pinnawala Open Zoo");
  const html =
    "<title>Pinnawala Zoo | Official</title><h2>Ticket prices</h2><table><td>Foreign Adults</td><td>USD 11.80</td></table><table><td>Foreign Adults</td><td>USD 23.60</td></table>";
  assert.equal(zooDetails(html, info).foreign, 11.8);
  assert.equal(zooDetails(html, info).parkingFee, undefined);
  assert.equal(zooDetails(html, zooSource("Pinnawala Elephant Orphanage")), undefined);
  const result = (data) =>
    suggestedDetails([
      { type: "web_search_call", action: { sources: [{ url: info }] } },
      { type: "message", content: [{ type: "output_text", text: JSON.stringify(data) }] },
    ]);
  assert.equal(result({ source: info, local: 0, entrance: true }).local, 0);
  assert.equal(result({ source: info, local: 0, entrance: true }).entrance, undefined);
  assert.equal(result({ source: "https://example.org", local: 2 }), undefined);
  assert.equal(result({ source: info, foreign: 12 }), undefined);
  assert.equal(
    (
      await lookup(
        new Request(url, {
          method: "POST",
          headers: { origin: "http://localhost", host: "localhost" },
        }),
      )
    ).status,
    403,
  );
  assert.equal(kandy.length, 20);
  assert.equal(new Set(kandy.map((p) => p.id)).size, 20);
  assert.equal(kandy.filter((p) => !p.published).length, 15);
  const entryForm = new FormData();
  entryForm.set("entryNotApplicable", "on");
  entryForm.set("parkingFee", "150");
  const visit = readVisit(entryForm);
  assert.equal(visitorFee(visit, "foreign"), "Not applicable");
  assert.equal(visitorFee(visit, "parkingFee"), "LKR 150");
  assert.equal(visitorFee({ local: 0 }, "local"), "Free");
  assert.equal(visitorFee({}, "local"), "Unknown");
  entryForm.set("child", "100");
  assert.throws(() => readVisit(entryForm), /blank/);
  const temple = kandy.find((p) => p.name.startsWith("Temple"));
  const noTickets = buildCatalogue([{ ...temple, visit }]).find((p) => p.id === temple.id);
  assert.equal(noTickets.fee, 0);
  assert.equal(noTickets.unknownFee, false);
  for (const q of ["Dalada Maligava", "Dalada Maligawa", temple.visit.si, temple.visit.ta]) {
    assert.equal(searchMap(q, kandy, [])[0].pin, temple.id);
    assert.deepEqual(
      (await (await get("q=" + encodeURIComponent(q))).json()).map((p) => p.id),
      [temple.id],
    );
  }
  const draft = kandy.find((p) => !p.published);
  const list = async (query) => {
    const response = await get(query);
    assert.equal(response.status, 200);
    return response.json();
  };
  const all = await list("");
  assert(all.every((p) => p.published && !("distanceKm" in p)));
  const filters = new URLSearchParams({
    district: "KANDY",
    town: temple.town.toLowerCase(),
    category: "temples",
    q: "Kandy Dalada",
  });
  assert.deepEqual(
    (await list(filters)).map((p) => p.id),
    [temple.id],
  );
  for (const key of ["town", "category", "district"]) {
    const mismatch = new URLSearchParams(filters);
    mismatch.set(key, "No match");
    assert.deepEqual(await list(mismatch), []);
  }
  const center = "lat=" + temple.lat + "&lng=" + temple.lng;
  const nearby = await list(center);
  assert(nearby.length > 1);
  assert.equal(nearby[0].id, temple.id);
  assert.equal(nearby[0].distanceKm, 0);
  assert(
    nearby.every(
      (p, i) =>
        p.published && p.distanceKm <= 15 && (!i || p.distanceKm >= nearby[i - 1].distanceKm),
    ),
  );
  assert.deepEqual(await list(center + "&radiusKm=15"), nearby);
  assert.deepEqual(await list(center + "&radiusKm=0.01"), [nearby[0]]);
  assert.deepEqual(await list(center + "&" + filters), [nearby[0]]);
  const north = await list(
    "id=" + temple.id + "&lat=" + (temple.lat + 0.01) + "&lng=" + temple.lng,
  );
  assert(Math.abs(north[0].distanceKm - 1.112) < 0.001);
  for (const invalid of [
    "lat=7",
    "lng=80",
    "radiusKm=1",
    "lat=0&lng=80",
    "lat=7&lng=80abc",
    center + "&radiusKm=",
    center + "&radiusKm=-2",
    center + "&radiusKm=0",
  ]) {
    assert.equal((await get(invalid)).status, 400, invalid);
  }
  const hidden = "id=" + draft.id + "&lat=" + draft.lat + "&lng=" + draft.lng;
  assert.deepEqual(await list(hidden), []);
  assert.equal((await get("manage=1&" + hidden)).status, 403);
  assert.equal((await get("manage=1")).status, 403);
  assert.deepEqual(await (await get("id=" + draft.id)).json(), []);
  assert.equal((await save(draft, {})).status, 403);
  assert.equal((await batch(null)).status, 403);
  admin = true;
  assert.deepEqual(await list(hidden), []);
  assert.equal((await list("manage=1&" + hidden))[0].id, draft.id);
  assert.equal((await save(draft, { description: "Test", published: "on" })).status, 400);
  const fields = {
    description: "Test",
    published: "on",
    entrance: "on",
    source: "https://example.org",
    checked: "2025-01-01",
    review: "2028-01-01",
    opens: "09:00",
    last: "16:00",
    closes: "17:00",
    local: 0,
    duration: 60,
    lat: "7.3",
    lng: "80.64",
    weekday: 0,
  };
  const response = await save(draft, fields);
  assert.equal(response.status, 200);
  const edited = await response.json();
  assert.equal(reviewState(edited, "2027-12-31"), "Verified");
  assert.equal(reviewState(edited, "2028-01-01"), "Review due");
  assert(matchesStatus(edited, "Published", "2028-01-01"));
  assert.equal((await save(edited, { ...fields, review: "2025-01-02" })).status, 400);
  assert.equal(edited.visit.local, 0);
  assert.equal(edited.visit.foreign, undefined);
  assert(!visitFits(edited.visit, "2027-01-11"));
  assert(!visitFits(edited.visit, "2027-01-10", 961));
  assert(
    !visitFits({ ...edited.visit, closedFrom: "2027-01-09", closedTo: "2027-01-10" }, "2027-01-10"),
  );
  const plan = async () => {
    const t = foundation(
      { origin: "kandy", stops: ["kandy"], pace: 2, party: "Family", mode: "Car", request: "" },
      "2027-01-10",
      1,
      2,
      10000,
      [],
    );
    return generateDay(t, 0, "", [draft.id], [], true, buildCatalogue(await places())).find(
      (i) => i.spot === draft.id,
    );
  };
  const first = await plan();
  assert.deepEqual(first.fromPin, [7.3, 80.64]);
  assert(first.time < "14:00");
  const next = await (await save(edited, { ...fields, opens: "14:00" })).json();
  const second = await plan();
  assert.equal(second.time, "14:00");
  assert.equal(second.end, "15:00");
  assert.equal((await save(edited, fields)).status, 409);
  assert.equal((await save(next, {})).status, 200);
  assert.equal(await plan(), undefined);
  const catalog = await places();
  const candidate = { ...temple, id: "new", name: "Different site", visit: {} };
  assert.equal(duplicate(candidate, [temple]).exact, false);
  assert.equal(duplicate({ ...candidate, name: "Dalada Maligawa" }, [temple]).exact, true);
  assert.equal(duplicate(temple, [temple]), undefined);
  assert.equal((await save(temple, { id: "", name: "Dalada Maligawa" })).status, 409);
  const csv =
    'name,town,district,category,lat,lng,description,local\r\n"First, Test",Matara,Matara,Nature,5.96,80.555,"Test, guide",0\r\n';
  const mixed =
    csv +
    "First Test,Matara,Matara,Nature,5.96,80.555,,0\nBroken,Matara,Matara,Nature,0,0,,0\nFees,Matara,Matara,Nature,5.99,80.575,,-1";
  assert.equal((await batch("invalid")).status, 400);
  assert.equal((await batch(csv + "bad,row")).status, 400);
  assert.equal((await batch(csv.replace("name,", "published,"))).status, 400);
  const preview = await (await batch(mixed)).json();
  assert.equal(preview.count, 1);
  assert.equal(preview.report.filter((r) => r.issue).length, 3);
  assert.equal((await places()).length, catalog.length);
  assert.equal((await batch(csv, preview.token)).status, 409);
  const imported = await (await batch(mixed, preview.token)).json();
  assert.equal(imported.added.length, 1);
  assert.equal(imported.added[0].published, false);
  assert.equal(imported.added[0].description, "Test, guide");
  assert.equal(imported.added[0].visit.local, 0);
  assert.equal((await batch(mixed, preview.token)).status, 409);
  assert.equal((await (await batch(csv)).json()).count, 0);
  const seed = await (await batch(null)).json();
  assert.equal(seed.count, 100);
  const currency = new FormData();
  currency.set("foreignCurrency", "EUR");
  assert.throws(() => readVisit(currency), /LKR or USD/);
  assert.equal(visitorFee({ foreign: 1770 }, "foreign"), "LKR 1,770");
  assert.equal((await batch(null, seed.token)).status, 200);
  const orphanage = (await places()).find((p) => p.name === "Pinnawala Elephant Orphanage");
  assert.equal(new URL(orphanage.visit.source).hostname, "nationalzoo.gov.lk");
  assert.equal(visitorFee(orphanage.visit, "foreign"), "USD 17.70");
  assert.equal(visitorFee(orphanage.visit, "foreignChild"), "USD 8.85");
  assert.equal(visitorFee(orphanage.visit, "local"), "LKR 295");
  assert.equal(visitorFee(orphanage.visit, "child"), "LKR 118");
  assert.equal(visitorFee(orphanage.visit, "parkingFee"), "Unknown");
  assert.equal((await (await batch(null)).json()).count, 0);
  assert.equal((await places()).length, catalog.length + 101);
  assert.equal(
    (await places()).filter((p) => reviewState(p, "2026-12-30") === "Check district").length,
    6,
  );
  admin = false;
  assert.deepEqual(await list("q=First%20Test"), []);
  assert.equal((await list("")).length, catalog.filter((p) => p.published).length);
  console.log("Import, duplicates, review, and private NSDI drafts passed.");
  console.log(
    "Kandy aliases, permissions, publication, fee validation, hours, closures, pin and itinerary updates passed.",
  );
}
const cwd = process.cwd(),
  tmp = fs.mkdtempSync(require("node:path").join(require("node:os").tmpdir(), "place-test-"));
process.chdir(tmp);
test().finally(() => {
  process.chdir(cwd);
  fs.rmSync(tmp, { recursive: true, force: true });
});
