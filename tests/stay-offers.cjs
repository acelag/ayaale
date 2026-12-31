/* eslint-disable @typescript-eslint/no-require-imports -- Run standalone against the TypeScript modules. */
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
  exports: {
    price: (h) => Math.round(h.rate * (100 - h.discount)) / 100,
    unit: () => "night",
    validity: () => "Stay by 20 Jan 2031",
  },
};
const { valid } = require("../app/trips/model.ts");
const { foundation } = require("../app/trips/discovery.ts");
const { openStays, stayOffers, stayCost, chooseOffer } = require("../app/trips/stay-offers.ts");

const guide = {
  origin: "colombo",
  stops: ["kandy", "ella"],
  party: "Couple",
  mode: "Car",
  pace: 2,
  request: "",
};
const make = (days, manual = false) => foundation(guide, "2031-01-10", days, 2, 0, [], manual);
const early = "2030-12-01";
const at = (s) => Date.parse(s + "+05:30");
const offer = (id, extra) => ({
  id,
  name: id,
  city: "Kandy",
  rate: 1000,
  discount: 25,
  expires: at("2031-01-20T23:00"),
  ...extra,
});
const brief = (list) => list.map((s) => [s.area, s.day, s.until, !!s.item]);

// Suggested hotels, and nights without a hotel in a trip planned by hand
const trip = make(4);
assert.deepEqual(brief(openStays(trip, early)), [
  ["kandy", 0, 2, true],
  ["ella", 2, 3, true],
]);
assert.deepEqual(brief(openStays(make(4, true), early)), [
  ["kandy", 0, 2, false],
  ["ella", 2, 3, false],
]);
// Only nights that are left, once the trip is under way
assert.deepEqual(brief(openStays(trip, "2031-01-11")), [
  ["kandy", 1, 2, true],
  ["ella", 2, 3, true],
]);
assert.deepEqual(openStays(trip, "2031-01-13"), []);
assert.deepEqual(openStays({ ...trip, guide: undefined, items: [] }, early), []);
// A chosen hotel is left alone.
const booked = { ...trip, items: trip.items.map((i) => ({ ...i, booked: true })) };
assert.deepEqual(openStays(booked, early), []);

// Nearby, stays only, and valid on both nights in Sri Lanka time
const [kandy, ella] = openStays(trip, early);
const find = (list, stay = kandy) => stayOffers(trip, stay, list).map((n) => n.offer.id);
assert.deepEqual(
  find([
    offer("dear", { rate: 2000 }),
    offer("cheap", { kind: "Stays" }),
    offer("last-night", { expires: at("2031-01-11T00:30"), rate: 3000 }),
    offer("too-short", { expires: at("2031-01-10T23:59") }),
    offer("too-late", { starts: at("2031-01-11T00:00") }),
    offer("meal", { kind: "Dining" }),
    offer("far", { city: "Galle" }),
    offer("unknown", { city: "Nowhere" }),
  ]),
  ["cheap", "dear", "last-night"],
);
assert.deepEqual(find([offer("a"), offer("b", { city: "Ella" })], ella), ["b"]);

// Choosing one replaces the suggestion and keeps its times.
const chosen = chooseOffer(trip, kandy, offer("Lake Inn"));
assert(valid(chosen.trip));
assert.equal(stayCost(kandy, offer("x")), 1500);
assert.deepEqual(
  chosen.trip.items.filter((i) => i.type === "Stay").map((i) => [i.title, i.day, i.until, i.cost]),
  [
    ["Hotel near Ella centre", 2, 3, 11000],
    ["Lake Inn", 0, 2, 1500],
  ],
);
assert.deepEqual([chosen.item.time, chosen.item.end], [kandy.item.time, "06:30"]);
assert.equal(chosen.item.booked, false);
assert.deepEqual(chosen.item.fromPin, [7.29, 80.634]);
const exact = chooseOffer(trip, kandy, offer("x", { coordinates: "7.2700,80.6100" }));
assert.deepEqual(exact.item.fromPin, [7.27, 80.61]);
assert.deepEqual(brief(openStays(chosen.trip, early)), [["ella", 2, 3, true]]);
// Under way: the night already spent stays as it was.
const [rest] = openStays(trip, "2031-01-11");
const later = chooseOffer(trip, rest, offer("Late Inn"));
assert.deepEqual(
  later.trip.items
    .filter((i) => i.type === "Stay" && i.area === "kandy")
    .map((i) => [i.title, i.day, i.until]),
  [
    ["Hotel near Kandy centre", 0, 1],
    ["Late Inn", 1, 2],
  ],
);
// A trip planned by hand: out early to the next town, or at the usual time on the last day.
const [a, b] = openStays(make(4, true), early);
assert.equal(chooseOffer(make(4, true), a, offer("x")).item.end, "06:30");
assert.equal(chooseOffer(make(4, true), b, offer("x", { city: "Ella" })).item.end, "11:00");
// A package takes its own nights, and the suggested hotel keeps the rest.
const pack = (nights) => offer("Pack", { sold: { by: "package", guests: 10, nights } });
assert.deepEqual([find([pack(1)]), find([pack(2)]), find([pack(3)])], [["Pack"], ["Pack"], []]);
assert.equal(stayCost(kandy, pack(1)), 750);
const packed = chooseOffer(trip, kandy, pack(1));
assert.deepEqual([packed.item.day, packed.item.until, packed.item.cost], [0, 1, 750]);
assert.deepEqual(brief(openStays(packed.trip, early))[0], ["kandy", 1, 2, true]);
console.log("Stay offer tests passed");
