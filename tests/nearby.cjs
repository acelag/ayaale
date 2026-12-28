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
const card = require.resolve("../app/card.tsx");
require.cache[card] = {
  loaded: true,
  exports: { price: (h) => (h.rate * (100 - h.discount)) / 100, money: String },
};
const { distance, distanceLabel, nearbyKm, nearbyOffers } = require("../app/map/nearby.ts");
const near = (a, b) => assert(Math.abs(a - b) < 1, a + " is not close to " + b);
near(distance([6.9271, 79.8612], [7.2906, 80.6337]), 94.4);
assert.equal(distance([7, 80], [7, 80]), 0);
const place = { lat: 7.2936, lng: 80.6413 };
const offer = (id, extra = {}) => ({ id, city: "Kandy", rate: 100, discount: 10, ...extra });
const ids = (rows) => rows.map((n) => n.offer.id);
const rows = nearbyOffers(place, [
  offer("far", { city: "Colombo" }),
  offer("dear", { rate: 900 }),
  offer("cheap"),
  offer("pinned", { coordinates: "7.2936,80.6413" }),
  offer("pinned-far", { coordinates: "6.03,80.21" }),
  offer("unknown-town", { city: "Nowhere", district: "Kandy" }),
]);
// Exact pins win over the town, and towns that cannot be located are left out.
assert.deepEqual(ids(rows), ["pinned", "cheap", "dear"]);
assert(rows.every((n) => n.km <= nearbyKm));
assert.equal(rows[0].exact, true);
assert.equal(rows[1].exact, false);
assert.equal(distanceLabel({ km: 0.4, exact: true }), "Under 1 km away");
assert.equal(distanceLabel({ km: 3.24, exact: true }), "3.2 km away");
assert.equal(distanceLabel({ km: 0.4, exact: false }), "In the same area");
assert.equal(distanceLabel({ km: 3.24, exact: false }), "About 3 km away");
assert.deepEqual(nearbyOffers(place, []), []);
// Exact venue pins stay separate from the approximate town pin.
const { offerPins } = require("../app/map/offer-pins.ts");
const pins = offerPins([
  offer("a", { name: "Lake Inn", coordinates: "7.2801,80.6502", rate: 500 }),
  offer("b", { name: "lake inn ", coordinates: " 7.2801, 80.6502 " }),
  offer("c", { name: "Hill Inn", coordinates: "7.31,80.62" }),
  offer("d", { name: "Town Inn" }),
  offer("e", { name: "Bad Pin", coordinates: "0,0" }),
]);
assert.equal(pins.length, 3);
const [lake, hill, town] = pins;
assert.deepEqual([lake.lat, lake.lng, lake.exact], [7.2801, 80.6502, true]);
assert.deepEqual([lake.area, lake.label, lake.deals.length], ["lake inn", "Rs. 90", 2]);
assert.deepEqual([hill.area, hill.exact], ["Hill Inn", true]);
assert.deepEqual([town.area, town.exact, town.deals.length], ["Kandy", false, 2]);
assert.equal(new Set(pins.map((p) => p.id)).size, 3);
const mixed = (extra) =>
  offerPins([
    offer("a", { name: "A", coordinates: "7.28,80.65" }),
    offer("b", { name: "B", coordinates: "7.28,80.65", ...extra }),
  ])[0].area;
assert.equal(mixed({}), "Kandy");
assert.equal(mixed({ city: "Peradeniya" }), "Shared location");
console.log(
  "Passed exact and approximate offer pins, nearby distance, radius, exact pins, unknown towns and ordering.",
);
