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
    unit: (h) => (!h.kind || h.kind === "Stays" ? "night" : "person"),
    validity: () => "Valid until 31 Dec 2030",
  },
};
const { empty, valid } = require("../app/trips/model.ts");
const { foundation } = require("../app/trips/discovery.ts");
const { matches, saveMatch, savedWarning, hiddenKey, planned } = require("../app/trips/matches.ts");
const { openStays } = require("../app/trips/stay-offers.ts");
const { termsError, restriction, service, serviceHours } = require("../app/offer-terms.ts");
const now = Date.parse("2031-01-01T09:00:00+05:30");
const trip = foundation(
  { origin: "kandy", stops: ["kandy"], party: "Family", pace: 2, mode: "Car", request: "" },
  "2031-01-11",
  3,
  5,
  100000,
  [],
  true,
);
const stop = (id, time, end) => ({
  ...empty,
  id,
  title: id,
  time,
  end,
  day: 0,
  until: 0,
  fromPin: [7.29, 80.64],
});
trip.items = [stop("Museum", "09:00", "11:30"), stop("Gardens", "14:00", "18:00")];
const lunch = {
  id: "lunch",
  name: "Kandy Cafe",
  city: "Kandy",
  kind: "Dining",
  meal: "Lunch",
  rate: 2500,
  discount: 0,
  coordinates: "7.29,80.64",
  expires: Date.parse("2031-01-31T23:59:00+05:30"),
  terms: { min: 2, max: 5, opens: "12:00", closes: "14:00", duration: 60, excluded: "2031-01-12" },
};
const find = (offers, t = trip) => matches(t, 0, offers, now);
const [m] = find([lunch]);
assert.equal(m.cost, 12500);
assert.equal(m.time, "12:30");
assert.match(m.route, /Museum → Kandy Cafe → Gardens/);
const saved = saveMatch(trip, 0, m);
assert(valid(saved.trip));
assert.equal(saved.item.booked, false);
assert.equal(planned(saved.trip), 12500);
assert.equal(savedWarning(saved.trip, saved.item, [lunch], now), "");
assert.match(
  savedWarning(saved.trip, { ...saved.item, day: 1, until: 1 }, [lunch], now),
  /excludes/,
);
assert.match(savedWarning(saved.trip, saved.item, [], now), /no longer/);
assert.match(savedWarning({ ...saved.trip, people: 6 }, saved.item, [lunch], now), /Maximum/);
assert.equal(matches(trip, 1, [lunch], now).length, 0);
assert.equal(find([lunch], { ...trip, dismissedOffers: [hiddenKey(trip, 0, lunch.id)] }).length, 0);
for (const patch of [
  { enabled: false },
  { expires: now - 1 },
  { starts: lunch.expires },
  { terms: { min: 6 } },
  { terms: { max: 4 } },
  { terms: { weekdays: [6] } },
  { terms: { duration: 200 } },
  { coordinates: "6.93,79.85" },
])
  assert.equal(find([{ ...lunch, ...patch }]).length, 0, JSON.stringify(patch));
const dayOut = { ...lunch, id: "pool", kind: "Day Outs", terms: { duration: 180, extra: 400 } };
assert.equal(find([dayOut]).length, 0);
assert.equal(find([dayOut], { ...trip, items: [] })[0].cost, 12900);
const [stay] = openStays(trip, "2031-01-01");
const h = { ...lunch, id: "hotel", kind: "Stays", terms: { capacity: 2, extra: 1000 } };
const [hotel] = matches(trip, 0, [h], now, stay);
assert.equal(hotel.cost, 16000);
{
  const { schedule } = require("../app/trips/schedule.ts");
  assert.equal(hotel.time, "18:00");
  const saved = saveMatch(trip, 0, hotel);
  assert.equal(saved.item.time, hotel.time);
  assert.equal(saved.trip.items.find((i) => i.id === saved.item.id).time, hotel.time);
  assert.equal(schedule([...trip.items, saved.item]).warnings.length, 0);
  assert.ok(schedule([...trip.items, { ...saved.item, time: "14:00" }]).warnings.length);

  const free = { ...trip, items: [] };
  const today = (time) => Date.parse(trip.start + "T" + time + ":00+05:30");
  const [late] = matches(free, 0, [h], today("16:01"), stay);
  assert.ok(late.time >= "16:01");
  assert.equal(matches(free, 0, [h], today("23:31"), stay).length, 0);
  const busy = { ...trip, items: [stop("Tour", "13:00", "23:59")] };
  assert.equal(matches(busy, 0, [h], now, stay).length, 0);

  const tea = {
    ...lunch,
    meal: "High tea",
    terms: { opens: "14:00", closes: "17:00", duration: 60 },
  };
  for (const [time, expected] of [
    ["14:30", "15:00"],
    ["15:00", "14:00"],
  ]) {
    const items = [{ ...saved.item, time }];
    const [match] = matches({ ...trip, items }, 0, [tea], now);
    assert.equal(match.time, expected);
  }
}
assert.equal(saveMatch(trip, 0, hotel).item.cost, 16000);
assert.equal(matches(trip, 0, [{ ...h, terms: { excluded: "2031-01-12" } }], now, stay).length, 0);
assert.deepEqual(
  find([5000, 4000, 3000, 2000].map((rate) => ({ ...lunch, id: String(rate), rate }))).map(
    (m) => m.cost,
  ),
  [10000, 15000, 20000],
);
const initial = foundation(trip.guide, trip.start, 3, 5, 100000, []);
const [swap] = find([lunch], initial);
assert(swap.replace);
assert.equal(planned(saveMatch(initial, 0, swap).trip) - planned(initial), swap.delta);
assert(termsError({ opens: "15:00", closes: "14:00" }));
// Service can run past midnight.
for (const closes of ["00:00", "01:00", "06:00"])
  assert.equal(termsError({ opens: "19:00", closes, duration: 90 }), "");
assert(termsError({ opens: "23:00", closes: "00:00", duration: 90 }));
assert(termsError({ opens: "19:00" }));
assert.equal(serviceHours({ opens: "19:00", closes: "00:00" }), "19:00 to midnight");
assert.equal(serviceHours({ opens: "19:00", closes: "01:00" }), "19:00 to 01:00 the next day");
{
  const bar = { ...lunch, meal: "Dinner", terms: { opens: "18:00", closes: "01:00" } };
  assert.equal(service(bar).finish, 1500);
  const at = (start, end) => restriction(bar, 2, trip.start, 1, start, end);
  assert.equal(at("22:00", "23:30"), "");
  assert.equal(at("23:30", "00:30"), "");
  assert(at("23:30", "01:30"));
  assert(at("17:00", "18:30"));
  const [found] = matches({ ...trip, items: [] }, 0, [bar], now);
  assert(found.time >= "18:00" && found.end > found.time);
}
assert(termsError({ excluded: "2031-02-30" }));
assert(termsError({ extra: -1 }));
assert(!termsError(lunch.terms));
assert(restriction(lunch, 5, trip.start, 1, "11:00", "12:00"));
console.log("Trip matches, stops, group totals, validity, saved warnings and exclusions passed");
