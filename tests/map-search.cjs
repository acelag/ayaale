/* eslint-disable @typescript-eslint/no-require-imports -- Run standalone against the TypeScript module. */
const assert = require("node:assert/strict");
const ts = require("typescript"),
  fs = require("node:fs");
require.extensions[".ts"] = require.extensions[".tsx"] = (m, f) =>
  m._compile(
    ts.transpile(fs.readFileSync(f, "utf8"), {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    }),
    f,
  );
require.cache[require.resolve("../app/card.tsx")] = {
  loaded: true,
  exports: { price: (h) => h.rate, money: String },
};
const { searchMap } = require("../app/map/search.ts");
const { offerPins } = require("../app/map/offer-pins.ts");
const { districts } = require("../app/offer-locations.ts");
const { inBounds } = require("../app/map/place.ts");
const places = [
  {
    id: "rock",
    name: "Sigiriya Rock Fortress",
    category: "Heritage",
    town: "Sigiriya",
    lat: 7.95,
    lng: 80.76,
  },
];
const h = (id, name, extra) => ({ id, name, city: "Kandy", rate: 100, ...extra });
const pins = offerPins([
  h("1", "Lake Café Inn", { coordinates: "7.28,80.65" }),
  h("2", "Lake Café Inn", { coordinates: "7.28,80.65" }),
  h("3", "Town Stay"),
]);
const find = (q) => searchMap(q, places, pins);
for (const q of ["", " ", "k", "!!", "zzzzz"]) assert.deepEqual(find(q), []);
for (const name of districts) {
  const [first] = find(name);
  assert.deepEqual([first.kind, first.name], ["District", name]);
  assert(inBounds(first.lat, first.lng));
}
assert.deepEqual(
  find("kandy")
    .slice(0, 2)
    .map((r) => r.kind),
  ["District", "Town"],
);
for (const q of ["nuwaraeliya", "NUWARA  eliya", "nuwara-eliya"])
  assert.equal(find(q)[0].name, "Nuwara Eliya");
const rock = find("rock fort").find((r) => r.kind === "Place");
assert.equal(rock.pin, "rock");
const cafe = find("lake cafe");
assert.equal(cafe.length, 1, "one result for a venue with two offers");
assert.deepEqual([cafe[0].kind, cafe[0].detail, cafe[0].zoom], ["Venue", "Kandy · 2 offers", 15]);
assert(pins.some((p) => p.id === cafe[0].pin));
assert.equal(find("town stay")[0].zoom, 13);
assert.equal(find("ga").length, 8);
console.log("Passed map search for districts, towns, places, venues, spelling and limits.");
