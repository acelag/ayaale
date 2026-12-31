/* eslint-disable @typescript-eslint/no-require-imports -- Run standalone against the TypeScript modules. */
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
const { matching, noMatches, rescue } = require("../app/offer-list.ts");
const offer = (id, kind, category, district, meal = "") => ({
  id,
  kind,
  category,
  district,
  meal,
  expires: Date.parse("2027-01-02T23:59+05:30"),
});
const offers = [
  offer("a", "Stays", "Hill country", "Kandy", "Half board"),
  offer("b", undefined, "Beach", "Galle", "Breakfast included"),
  offer("c", "Dining", "City", "Colombo"),
  offer("d", "Day Outs", "Beach", "Galle"),
];
const all = {
  type: "All",
  meal: "",
  area: "All offers",
  district: [],
  dates: null,
  guests: 0,
  found: null,
};
const ids = (wanted, ...without) =>
  matching(offers, { ...all, ...wanted }, ...without).map((h) => h.id);

assert.deepEqual(ids({}), ["a", "b", "c", "d"]);
// Offers from before types existed count as stays.
assert.deepEqual(ids({ type: "Stays" }), ["a", "b"]);
assert.deepEqual(ids({ type: "Stays", meal: "Half board" }), ["a"]);
assert.deepEqual(ids({ area: "Beach", found: new Set(["a", "d"]) }), ["d"]);
assert.deepEqual(ids({ district: ["Galle", "Kandy"] }), ["a", "b", "d"]);
// Counts leave out their own filter and keep the rest.
assert.deepEqual(ids({ type: "Dining", area: "Beach" }, "type"), ["b", "d"]);
assert.deepEqual(ids({ type: "Dining", district: ["Kandy"] }, "district"), ["c"]);

const cityDayOuts = { ...all, type: "Day Outs", area: "City" };
assert.equal(noMatches(cityDayOuts, ""), "No day outs in the city.");
assert.deepEqual(rescue(offers, cityDayOuts), { part: "area", label: "All areas", count: 1 });
const ellaInGalle = { ...all, district: ["Galle"], found: new Set(["a"]) };
assert.equal(noMatches(ellaInGalle, " Ella "), "No offers in Galle match “Ella”.");
assert.equal(rescue(offers, ellaInGalle).part, "district");
assert.equal(
  noMatches({ ...all, type: "Stays", meal: "Half board", district: ["Galle", "Jaffna"] }, "", true),
  "No saved stays with half board in the 2 districts you chose.",
);
// Nothing to suggest when no single filter is to blame.
assert.equal(rescue(offers, { ...cityDayOuts, found: new Set() }), undefined);

// Dates: a stay needs every night, and leaves on the last day. The rest need one of the days.
const { datesLabel, datesValue, onDates, readDates } = require("../app/offer-dates.ts");
const sriLanka = (s) => Date.parse(s + "+05:30");
const on = (from, to, kind, extra) =>
  onDates({ kind, expires: sriLanka("2027-01-02T23:59"), ...extra }, { from, to });
assert(on("2027-01-01", "2027-01-03"), "Friday and Saturday night");
assert(!on("2027-01-01", "2027-01-04"), "Sunday night is too late");
assert(on("2027-01-02", "2027-01-02") && !on("2027-01-03", "2027-01-03"), "one day is one night");
assert(on("2027-01-02", "2027-01-09", "Dining") && !on("2027-01-03", "2027-01-09", "Day Outs"));
const later = { starts: sriLanka("2027-01-02T09:00") };
assert(
  !on("2027-01-01", "2027-01-03", "Stays", later) &&
    on("2027-01-01", "2027-01-03", "Dining", later),
);
// Days the hotel leaves out: Saturdays, or a listed date.
for (const terms of [{ weekdays: [6] }, { excluded: "2027-01-02" }]) {
  assert(!on("2027-01-01", "2027-01-03", "Stays", { terms }));
  assert(on("2027-01-01", "2027-01-02", "Stays", { terms }));
  assert(!on("2027-01-02", "2027-01-03", "Day Outs", { terms }));
}
// This weekend, seen from each kind of day.
const weekendFrom = (today) => Object.values(readDates("weekend", today)).join(" ");
assert.equal(weekendFrom("2026-12-31"), "2027-01-02 2027-01-03");
assert.equal(weekendFrom("2027-01-02"), "2027-01-02 2027-01-03");
assert.equal(weekendFrom("2027-01-03"), "2027-01-03 2027-01-03");
assert.equal(weekendFrom("2027-01-04"), "2027-01-09 2027-01-10");
// Days that have passed are dropped, and an old link shows everything.
assert.equal(readDates("2027-01-01_2027-01-05", "2027-01-03").from, "2027-01-03");
assert.equal(readDates("2027-01-01_2027-01-05", "2027-01-06"), null);
assert.equal(datesValue("2027-01-09", "2027-01-05"), "2027-01-09_2027-01-09");
assert.equal(datesValue("", "2027-01-05"), "");
assert.equal(datesLabel({ from: "2027-01-02", to: "2027-01-03" }), "2–3 Jan");
assert.equal(datesLabel({ from: "2027-01-30", to: "2027-02-02" }), "30 Jan – 2 Feb");
const tooLate = { ...all, type: "Stays", dates: { from: "2027-01-09", to: "2027-01-10" } };
assert.deepEqual(ids(tooLate), []);
assert.equal(noMatches(tooLate, ""), "No stays for 9–10 Jan.");
assert.deepEqual(rescue(offers, tooLate), { part: "dates", label: "Any dates", count: 2 });

// Villas and packages are sold whole.
const { cleanSold, soldLabel, unitOf } = require("../app/offer-sold.ts");
const { basis, quote, restriction } = require("../app/offer-terms.ts");
const { searchOffers } = require("../app/offer-search.ts");
const villa = { kind: "Stays", sold: { by: "villa", guests: 10 }, rate: 100, discount: 0 };
const pack = { ...villa, sold: { by: "package", guests: 10, nights: 1 } };
const table = { ...villa, kind: "Dining", sold: { by: "package", guests: 10 } };
assert.deepEqual([villa, pack, table].map(unitOf), ["night", "package", "package"]);
assert.equal(soldLabel(villa), "Whole villa · Up to 10 guests");
assert.equal(soldLabel(pack), "2 days, 1 night · For 10 guests");
assert.equal(soldLabel(table), "For 10 guests");
const total = (h, people, nights) => quote(h, people, nights).total;
assert.deepEqual([total(villa, 8, 3), total(villa, 11, 3)], [300, 600], "a second villa past 10");
assert.deepEqual([total(pack, 10, 1), total(pack, 11, 1), total(table, 4)], [100, 200, 100]);
assert.equal(basis(villa, 8, 3), "1 villa × 3 nights");
assert.equal(basis(pack, 11, 1), "2 packages for up to 10 guests");
assert.equal(basis({ kind: "Stays", rate: 1, discount: 0 }, 3, 2), "2 rooms × 2 nights");
const ends = sriLanka("2027-01-02T23:59");
assert.equal(restriction({ ...pack, expires: ends }, 4, "2027-01-01", 1), "");
assert.match(restriction({ ...pack, expires: ends }, 4, "2027-01-01", 2), /for 1 night/);
// A package only has to fit somewhere in the visit.
const three = { sold: { by: "package", guests: 2, nights: 2 } };
assert(on("2027-01-01", "2027-01-09", "Stays", three), "1 to 3 January");
assert(!on("2027-01-02", "2027-01-09", "Stays", three), "its second night is too late");
assert(!on("2027-01-01", "2027-01-02", "Stays", three), "two nights in a one-night visit");
for (const bad of [
  { by: "villa", guests: 0 },
  { by: "package", guests: 4 },
  { by: "x", guests: 2 },
  3,
])
  assert.equal(cleanSold("Stays", bad), null);
assert.equal(cleanSold("Dining", { by: "villa", guests: 4 }), null);
assert.equal(cleanSold("Stays", undefined), undefined);
const named = (id, h) => ({
  ...h,
  id,
  name: "Inn",
  city: "Ella",
  room: "Room",
  meal: "Lunch",
  category: "City",
});
const search = (q) => [
  ...searchOffers(q, [named("v", villa), named("p", pack), named("t", table)]),
];
assert.deepEqual(search("villa for 10 pax"), ["v"]);
assert.deepEqual(search("2 days package"), ["p"]);
// A group of eight fits a villa for ten. Twelve don't.
const { party } = require("../app/offer-search.ts");
assert.deepEqual(
  [search("villa for 8 people"), search("villa for 12"), search("8 pax")],
  [["v"], [], ["v", "p", "t"]],
);
assert.deepEqual(
  [party("villa for 8 people").guests, party("for 2 days").guests, party("Ella").guests],
  [8, 0, 0],
);
const sizes = [
  named("v", villa),
  named("min", { kind: "Dining", terms: { min: 6 } }),
  named("room", { kind: "Stays" }),
];
const fits = (guests) => matching(sizes, { ...all, guests }).map((h) => h.id);
assert.deepEqual(
  [fits(0), fits(2), fits(12)],
  [
    ["v", "min", "room"],
    ["v", "room"],
    ["min", "room"],
  ],
);
const twelve = { ...all, type: "Stays", guests: 12, found: new Set(["v"]) };
assert.equal(noMatches(twelve, "villa"), "No stays for 12 guests match “villa”.");
assert.equal(rescue(sizes, twelve).part, "guests");
console.log("Offer list checks passed");
