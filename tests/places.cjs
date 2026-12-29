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
const { visitFits } = require("../app/map/visit.ts");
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
async function test() {
  assert.equal(kandy.length, 20);
  assert.equal(new Set(kandy.map((p) => p.id)).size, 20);
  assert.equal(kandy.filter((p) => !p.published).length, 15);
  const temple = kandy.find((p) => p.name.startsWith("Temple"));
  for (const q of ["Dalada Maligava", "Dalada Maligawa", temple.visit.si, temple.visit.ta]) {
    assert.equal(searchMap(q, kandy, [])[0].pin, temple.id);
    assert.deepEqual(
      (await (await get("q=" + encodeURIComponent(q))).json()).map((p) => p.id),
      [temple.id],
    );
  }
  const draft = kandy.find((p) => !p.published);
  assert.equal((await get("manage=1")).status, 403);
  assert.deepEqual(await (await get("id=" + draft.id)).json(), []);
  assert.equal((await save(draft, {})).status, 403);
  admin = true;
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
