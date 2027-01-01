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
      esModuleInterop: true,
    }),
    f,
  );
const home = require("../app/trips/home-model.ts");
const { makeSample, samples } = require("../app/trips/samples.ts");
const { valid } = require("../app/trips/model.ts");
const today = "2031-03-10";
const trip = (start, days = 2, more = {}) => ({
  id: start,
  name: "Trip",
  start,
  days,
  people: 2,
  budget: 0,
  items: [],
  notes: "",
  sample: false,
  ...more,
});

// The trip under way comes first, then the soonest. Past trips never lead.
const past = trip("2031-03-01"),
  older = trip("2031-02-01"),
  now = trip("2031-03-09", 3),
  soon = trip("2031-03-12");
assert.equal(home.nextTrip([soon, past, now], today), now);
assert.equal(home.nextTrip([past], today), undefined);
assert.equal(home.nextTrip([trip("2031-03-09")], today).start, "2031-03-09", "its last day");
assert.deepEqual(
  home.inOrder([older, soon, past, now], today).map((t) => t.start),
  [now, soon, past, older].map((t) => t.start),
);
const words = (start, days) => home.countdown(trip(start, days), today);
assert.equal(words("2031-03-13"), "Starts in 3 days");
assert.equal(words("2031-03-11"), "Starts tomorrow");
assert.equal(words("2031-03-10"), "Starts today");
assert.equal(words("2031-03-10", 1), "Today");
assert.equal(words("2031-03-09", 4), "Day 2 of 4");

// What is left to arrange.
const sample = makeSample(samples[0], undefined, "2031-03-20");
assert.equal(sample.start, "2031-03-20");
assert(valid(sample));
assert.equal(home.toDo(sample, today)[0], "No hotel chosen yet", "a suggested area isn't a hotel");
const booked = {
  ...sample,
  items: sample.items.map((i) => (i.type === "Stay" ? { ...i, booked: true } : i)),
};
assert.deepEqual(home.toDo(booked, today), []);
const emptyDay = { ...booked, items: booked.items.filter((i) => i.type === "Stay" || i.day === 0) };
assert(home.toDo(emptyDay, today).includes("Nothing planned on day 2"));
assert(home.toDo(trip("2031-03-20"), today).includes("Nothing planned yet"));
assert(
  home.toDo({ ...booked, budget: 1 }, today).some((line) => /^LKR [\d,]+ over budget$/.test(line)),
);

// Pictures come from the trip's own places, and every one exists.
assert.equal(home.pictureOf(sample), "/map/galle-unawatuna-beach.webp");
assert.equal(home.pictureOf({ ...sample, name: "Ours" }), "/map/galle-galle-fort-lighthouse.webp");
assert.equal(home.pictureOf(trip("2031-03-20")), undefined);
for (const s of samples)
  assert(fs.existsSync("public" + home.pictureOf(makeSample(s))), s.name + " has a picture");

// Trips from this browser are offered once, and never when the account has them already.
const local = [trip("2031-04-01", 2, { id: "a" }), trip("2031-04-05", 2, { id: "b" })];
assert.equal(home.toImport(local, [], []).length, 2);
assert.deepEqual(
  home.toImport(local, [], ["a"]).map((t) => t.id),
  ["b"],
);
assert.deepEqual(
  home.toImport(local, [{ ...local[1], id: "copy" }], []).map((t) => t.id),
  ["a"],
);

// Saved offers are suggested for a trip they fit, and for no other.
const now31 = Date.parse(today + "T09:00:00+05:30");
const offer = {
  id: "o",
  kind: "Stays",
  name: "Fort Inn",
  city: "Galle",
  district: "Galle",
  category: "Beach",
  room: "Sea room",
  meal: "Breakfast included",
  rate: 20000,
  discount: 10,
  image: "https://example.com/a.jpg",
  expires: Date.parse("2031-04-30T23:59:00+05:30"),
};
const fits = (more, trips = [sample]) =>
  home.savedFits(trips, [{ ...offer, ...more }], now31, today);
assert.equal(fits({}).length, 1);
assert.equal(fits({})[0].day, 0);
assert.equal(fits({ city: "Kandy", district: "Kandy" }).length, 0, "another town");
assert.equal(fits({ expires: Date.parse("2031-03-12T00:00:00+05:30") }).length, 0, "ends before");
assert.equal(fits({ terms: { min: 6 } }).length, 0, "for bigger groups");
assert.equal(fits({}, [{ ...sample, start: "2031-03-01" }]).length, 0, "a past trip");
assert.equal(fits({ kind: "Dining", room: "Lunch buffet", meal: "Lunch" }).length, 1);
const { saveMatch } = require("../app/trips/matches.ts");
const [fit] = fits({});
const added = { ...saveMatch(fit.trip, fit.day, fit.match).trip, budget: 0 };
assert(valid(added) && added.items.some((i) => i.offerId === "o"));
assert.equal(fits({}, [added]).length, 0, "already in the trip");
assert.deepEqual(home.toDo(added, today), ["Confirm Fort Inn"], "adding an offer books nothing");
const sure = { ...added, items: added.items.map((i) => ({ ...i, booked: true })) };
assert.deepEqual(home.toDo(sure, today), []);

// What to call people.
const { firstName } = require("../app/first-name.ts");
assert.equal(firstName("Nimal Perera"), "Nimal");
assert.equal(firstName("K. A. Perera"), "K. A. Perera");
assert.equal(firstName("Kamala (tester)"), "Kamala");
for (const none of [undefined, null, 3, "", "  "]) assert.equal(firstName(none), "");
console.log("Trip list checks passed");
