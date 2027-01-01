/* eslint-disable @typescript-eslint/no-require-imports -- Run standalone against the TypeScript modules. */
const assert = require("node:assert/strict");
const ts = require("typescript"),
  fs = require("node:fs");
require.extensions[".css"] = () => {};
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
const { whereabouts } = require("../app/trips/where.ts");
const ideas = require("../app/trips/ideas.ts");
const { addItem } = require("../app/trips/additions.ts");
const { buildCatalogue } = require("../app/map/catalogue.ts");
const { pictureOf, placesOf } = require("../app/trips/home-model.ts");
const { matches } = require("../app/trips/matches.ts");
const { blank, empty, shift, valid } = require("../app/trips/model.ts");

const start = "2031-01-10",
  now = Date.parse("2031-01-01T09:00:00+05:30");
const plan = (day, more) => ({
  ...empty,
  id: "p" + Math.random(),
  title: "Plan",
  day,
  until: day,
  ...more,
});
const trip = (items = [], more) => ({
  ...blank,
  id: "t",
  name: "Trip",
  start,
  days: 3,
  people: 2,
  items,
  ...more,
});
const bentota = plan(0, { title: "Lagoon Breeze", from: "Bentota", fromPin: [6.42, 80.0] });

// Where a day is spent comes from that day's plans, then the nearest day that says.
assert.equal(whereabouts(trip(), 0), undefined);
assert.equal(whereabouts(trip([bentota]), 0).name, "Bentota");
assert.equal(whereabouts(trip([bentota]), 2).name, "Bentota", "an empty day follows the last one");
const moving = trip([bentota, plan(1, { type: "Transport", from: "Bentota", to: "Galle" })]);
assert.equal(whereabouts(moving, 1).name, "Galle", "a journey ends somewhere new");
assert.equal(whereabouts(moving, 2).name, "Galle");
assert.equal(whereabouts(trip([plan(2, { from: "Kandy" })]), 0).name, "Kandy");
const guide = {
  origin: "colombo",
  stops: ["kandy", "ella"],
  party: "Couple",
  mode: "Car",
  pace: 2,
  request: "",
};
assert.equal(whereabouts(trip([], { guide, days: 4 }), 3).name, "Ella");

// Ideas: near, not planned already, at a time that fits, and ready to add.
const catalogue = buildCatalogue([]);
const kandy = trip([plan(0, { from: "Kandy", time: "09:00", end: "10:00" })]);
const near = whereabouts(kandy, 0);
const found = ideas.ideasFor(kandy, 0, near, catalogue);
assert.equal(found.length, 3);
assert(found.every((i) => i.km < 30 && i.item.day === 0 && i.item.time >= "10:00"));
assert(found.some((i) => i.photo && fs.existsSync("public" + i.photo)));
const next = addItem(kandy, found[0].item);
assert(valid(next));
assert(!ideas.ideasFor(next, 0, near, catalogue).some((i) => i.key === found[0].key));
const town = ideas.ideasFor(trip([plan(0, { from: "Kandy" })]), 1, near, catalogue);
assert.notDeepEqual(
  town.map((i) => i.key),
  found.map((i) => i.key),
  "another day in the same town starts with other ideas",
);
const beach = trip([bentota]);
const far = ideas.ideasFor(beach, 1, whereabouts(beach, 1), catalogue);
assert(
  far.length > 0 && far.every((i) => i.km > 30 && i.km <= 60),
  "a day out when nothing is close",
);
assert.match(ideas.away(far[0].km), /^About \d+ km away$/);
const abroad = trip([plan(0, { from: "Bangkok (BKK)" })]);
assert.deepEqual(ideas.ideasFor(abroad, 0, whereabouts(abroad, 0), catalogue), []);

// Searching offers and places.
const offer = (more) => ({
  id: "o",
  kind: "Dining",
  name: "Sea Table",
  city: "Bentota",
  district: "Galle",
  category: "Beach",
  room: "Seafood dinner",
  meal: "Dinner",
  rate: 3000,
  discount: 10,
  image: "https://example.com/a.jpg",
  expires: Date.parse("2031-03-01T00:00:00+05:30"),
  ...more,
});
const offers = [
  offer(),
  offer({ id: "k", name: "Hill Table", city: "Kandy", district: "Kandy" }),
  offer({ id: "s", name: "Sea Villa", kind: "Stays", room: "Pool villa" }),
  offer({ id: "old", name: "Gone", expires: now - 1 }),
];
const look = (want, query, t = beach, more) =>
  ideas
    .search(t, 1, want, query, { near: whereabouts(t, 1), offers, catalogue, now, ...more })
    .map((i) => i.key);
assert.deepEqual(look("Eat", "")[0], "o", "the closest comes first");
assert(!look("Eat", "").includes("k"), "other towns wait for a search");
assert(look("Eat", "hill").includes("k"));
assert(!look("Eat", "table").includes("old"));
assert.deepEqual(look("Stay", "pool"), ["s"]);
assert.deepEqual(look("Stay", "", beach, { nights: 2 }), [], "only one night is left from day 2");
assert(look("See", "lighthouse").length > 0);
assert(!look("See", "table").length);

// A name alone is enough, and every result is a trip that can be saved.
for (const [want, type] of [
  ["See", "Activity"],
  ["Eat", "Food"],
  ["Stay", "Stay"],
]) {
  for (const t of [beach, trip()]) {
    const item = ideas.ownItem(t, 1, want, " Amma’s place ", whereabouts(t, 1));
    assert.deepEqual([item.type, item.title, item.day], [type, "Amma’s place", 1]);
    assert.equal(item.until, want === "Stay" ? 2 : 1);
    assert(valid(addItem(t, item)));
  }
}
const drive = ideas.journey(beach, 1, {
  from: "Bentota",
  to: "Galle ",
  time: "09:00",
  mode: "Van",
});
assert.equal(drive.title, "Van to Galle");
assert(drive.end > "09:30" && drive.cost > 0);
const unknown = ideas.journey(beach, 1, {
  from: "Home",
  to: "Nowhere",
  time: "09:00",
  mode: "Car",
});
assert.deepEqual([unknown.end, unknown.cost], ["", 0]);
assert(valid(addItem(beach, drive)) && valid(addItem(beach, unknown)));

// Offers also show on a day with no plans yet, near where the trip is.
assert(matches(beach, 1, offers, now).some((m) => m.offer.id === "o"));

// Photos and places for the trip itself.
assert.equal(pictureOf(beach), undefined);
assert.equal(
  pictureOf(beach, (i) => (i.title === "Lagoon Breeze" ? "/a.webp" : undefined)),
  "/a.webp",
);
assert.deepEqual(placesOf(beach), ["Bentota"]);
assert.equal(shift(start, 1), "2031-01-11");

// An offer's terms become labels, as written now and before, and notes of one's own stay.
const { offerNote, placeOf } = require("../app/trips/offer-note.ts");
const added = (more) => ideas.itemFor(beach, { offer: offer(more) }, 1);
const until = Date.parse("2031-02-28T23:00:00+05:30");
let note = offerNote(added({ expires: until, sample: true }));
assert.deepEqual(note.labels, [
  "Sample offer",
  "10% off",
  "LKR 2,700 per person",
  "Valid until 28 Feb 2031",
]);
assert.equal(note.rest, "");
note = offerNote(added({ kind: "Stays", expires: until }));
assert.deepEqual(note.labels, ["10% off", "1 room × 1 night", "Stay by 28 Feb 2031"]);
const old =
  "Ayaale sample offer: 25% off, LKR 4,350 per person. Valid until 31 Dec 2026. Not booked. Confirm with the venue.";
assert(!offerNote({ offerId: "20", notes: old, cost: 4350 }).labels.some((l) => l.includes("LKR")));
note = offerNote({ offerId: "20", notes: old + " Bring towels." });
assert.deepEqual(note.labels, [
  "Sample offer",
  "25% off",
  "LKR 4,350 per person",
  "Valid until 31 Dec 2026",
]);
assert.equal(note.rest, "Bring towels.");
assert.deepEqual(offerNote({ offerId: "20", notes: "Call first" }), {
  labels: [],
  rest: "Call first",
});
assert.equal(offerNote({ notes: old }).rest, old, "only offers have terms");
assert.equal(placeOf({ title: "Galle Fort", from: "Galle Fort, Galle" }), "Galle");
assert.equal(placeOf({ title: "Lunch", from: "Galle" }), "Galle");

console.log("trip ideas ok");
