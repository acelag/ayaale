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
const h = (id, name, extra) => ({
  id,
  name,
  city: "Kandy",
  rate: 100,
  category: "",
  room: "",
  meal: "",
  ...extra,
});
const pins = offerPins([
  h("1", "Lake Café Inn", { coordinates: "7.28,80.65" }),
  h("2", "Lake Café Inn", { coordinates: "7.28,80.65" }),
  h("3", "Town Stay"),
  h("4", "Leaf Table", { city: "Ella", kind: "Dining", room: "Breakfast buffet" }),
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
// Misspelt names come first, ahead of names that only contain the letters.
for (const [typed, name] of [
  ["kandi", "Kandy"],
  ["candy", "Kandy"],
  ["trincomale", "Trincomalee"],
  ["nuwaraelya", "Nuwara Eliya"],
  ["nuwara eliye", "Nuwara Eliya"],
  ["anuradapura", "Anuradhapura"],
])
  assert.equal(find(typed)[0]?.name, name, typed);
assert(find("sigirya").some((r) => r.name === "Sigiriya Rock Fortress"));
assert.equal(find("matara")[0].name, "Matara", "a real place is never corrected");
// Kinds of offer and what they include find the venues.
for (const typed of ["dining", "restaurant", "breakfast", "brekfast"])
  assert(
    find(typed).some((r) => r.kind === "Venue" && r.name === "Leaf Table"),
    typed,
  );
assert(!find("breakfast").some((r) => r.name === "Town Stay"));
console.log("Passed map search for districts, towns, places, venues, spelling and limits.");

const { individualPins } = require("../app/map/offer-pins.ts");
const prices = individualPins(pins);
assert.equal(prices.length, 4);
assert.equal(new Set(prices.map((p) => p.id)).size, 4);
assert(prices.every((p) => p.deals.length === 1 && p.label === "Rs. 100"));
for (const pin of prices) {
  const source = pins.find((group) => group.id === pin.groupId);
  assert.deepEqual([pin.lat, pin.lng], [source.lat, source.lng]);
}
assert.deepEqual(
  prices.filter((p) => p.exact).map((p) => [p.lat, p.lng]),
  [
    [7.28, 80.65],
    [7.28, 80.65],
  ],
);

const { clusterPins } = require("../app/map/clusters.ts");
const at = (id, x, y, label) => ({ id, name: id, lat: y, lng: x, label });
const spot = (p) => ({ x: p.lng, y: p.lat });
const stack = [at("a", 0, 0, "Rs. 1"), at("b", 0, 0, "Rs. 2"), at("c", 0, 0, "Rs. 3")];
const far = at("d", 200, 0, "Rs. 4"),
  close = at("e", 30, 10, "Rs. 5");
let clusters = clusterPins([...stack, far, close], spot, 8);
assert.deepEqual(
  clusters.map((g) => [g.p.id, g.members.length, g.stacked]),
  [
    ["a", 4, false],
    ["d", 1, true],
  ],
);
// Zoomed right in, only offers at the very same point stay together.
clusters = clusterPins([...stack, close], spot, 18);
assert.deepEqual(
  clusters.map((g) => [g.p.id, g.members.length, g.stacked]),
  [
    ["a", 3, true],
    ["e", 1, true],
  ],
);
// A picked offer leads its own point and never disappears into a neighbour's.
clusters = clusterPins([...stack, close], spot, 8, stack[2]);
assert.deepEqual(
  clusters.map((g) => [g.p.id, g.members.length]),
  [
    ["c", 3],
    ["e", 1],
  ],
);
const mixed = [at("p", 0, 0), at("q", 5, 5), at("r", 0, 0, "Rs. 1")];
assert.deepEqual(
  clusterPins(mixed, spot, 8).map((g) => g.members.length),
  [2, 1],
);
