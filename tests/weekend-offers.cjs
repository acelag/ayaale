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
  exports: { price: (h) => h.rate },
};
const { currentOffers, shortList, weekendOffers } = require("../app/calendar/weekend-offers.ts");
const w = { start: "2027-01-15", end: "2027-01-17" };
const at = (s) => Date.parse(s + "+05:30");
const offer = (id, kind, expires, extra) => ({
  id,
  kind,
  expires: at(expires),
  rate: 100,
  ...extra,
});
const find = (list, today = "2026-12-28") => weekendOffers(list, w, today).map((h) => h.id);

// Stays need Friday and Saturday night. Checkout is on Sunday.
assert.deepEqual(
  find([
    offer("friday", "Stays", "2027-01-15T23:59"),
    offer("saturday", "Stays", "2027-01-16T23:59"),
    offer("legacy", undefined, "2027-02-01T00:00"),
    offer("before", "Stays", "2027-01-14T23:59"),
  ]),
  ["saturday", "legacy"],
);
// Day outs need one day. Dining is left out.
assert.deepEqual(
  find([
    offer("friday", "Day Outs", "2027-01-15T12:00"),
    offer("before", "Day Outs", "2027-01-14T23:59"),
    offer("meal", "Dining", "2027-02-01T00:00"),
  ]),
  ["friday"],
);
// Days a hotel leaves out: no Fridays or Saturdays, or a listed date.
const long2 = "2027-02-01T00:00";
assert.deepEqual(
  find([
    offer("weekdays", "Stays", long2, { terms: { weekdays: [5, 6] } }),
    offer("closed", "Stays", long2, { terms: { excluded: "2027-01-16" } }),
    offer("sunday-ok", "Day Outs", long2, { terms: { weekdays: [5, 6] } }),
    offer("one-night", "Stays", long2, { sold: { by: "package", guests: 2, nights: 1 } }),
    offer("week", "Stays", long2, { sold: { by: "package", guests: 2, nights: 7 } }),
  ]),
  ["one-night", "sunday-ok"],
);
// Sri Lanka dates, not UTC: 00:30 on Friday there is still Thursday in UTC.
assert.deepEqual(find([offer("early", "Day Outs", "2027-01-15T00:30")]), ["early"]);
// Start dates
const late = (id, kind, starts) => offer(id, kind, "2027-02-01T00:00", { starts: at(starts) });
assert.deepEqual(
  find([
    late("on-time", "Stays", "2027-01-15T09:00"),
    late("too-late", "Stays", "2027-01-16T09:00"),
    late("sunday", "Day Outs", "2027-01-17T09:00"),
    late("after", "Day Outs", "2027-01-18T09:00"),
  ]),
  ["on-time", "sunday"],
);
// Stays first, then cheapest
const long = "2027-02-01T00:00";
const mixed = [
  offer("trip", "Day Outs", long, { rate: 5 }),
  offer("dear", "Stays", long, { rate: 90 }),
  offer("cheap", "Stays", long, { rate: 20 }),
];
assert.deepEqual(find(mixed), ["cheap", "dear", "trip"]);
assert.equal(mixed[0].id, "trip", "the original list keeps its order");
// During the weekend, only what is left counts.
assert.deepEqual(find([offer("sat", "Stays", "2027-01-16T23:00")], "2027-01-16"), ["sat"]);
assert.deepEqual(find(mixed, "2027-01-17"), ["trip"], "no nights left on the last day");
assert.deepEqual(find([offer("gone", "Day Outs", "2027-01-15T23:00")], "2027-01-16"), []);
assert.deepEqual(find(mixed, "2027-01-18"), []);
const many = (stays, outings) =>
  shortList([
    ...Array.from({ length: stays }, () => ({ kind: "Stays" })),
    ...Array.from({ length: outings }, () => ({ kind: "Day Outs" })),
  ]).filter((h) => h.kind === "Day Outs").length;
assert.deepEqual([many(9, 5), many(9, 1), many(9, 0), many(2, 9), many(0, 9)], [2, 1, 0, 4, 6]);
assert.equal(shortList(Array(3).fill({ kind: "Stays" })).length, 3);
// Offers to show when nothing covers the dates
const now = at("2026-12-29T09:00");
assert.deepEqual(
  currentOffers(
    [
      offer("soon", "Stays", "2027-01-02T23:59"),
      offer("last", "Day Outs", "2027-01-09T23:59"),
      offer("last-cheap", "Stays", "2027-01-09T23:59", { rate: 50 }),
      offer("meal", "Dining", "2027-01-09T23:59"),
      offer("not-yet", "Stays", "2027-01-09T23:59", { starts: at("2027-01-05T00:00") }),
    ],
    now,
  ).map((h) => h.id),
  ["last-cheap", "last", "soon"],
);
console.log("Weekend offer tests passed");
