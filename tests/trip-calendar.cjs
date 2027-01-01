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
const { createElement } = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const notes = require("../app/trips/day-notes.ts");
const { blank, empty } = require("../app/trips/model.ts");
const Calendar = require("../app/trips/trip-calendar.tsx").default;

const names = (iso) => notes.holidaysOn(iso).map((h) => h.name);
assert.equal(notes.weekdayOf("2027-01-15"), "Fri");
assert.deepEqual(names("2027-01-15"), ["Thai Pongal"]);
assert.deepEqual(names("2027-01-22"), ["Duruthu Poya"]);
assert.deepEqual(names("2027-01-16"), []);
assert.deepEqual(names("2026-05-01"), ["Vesak Poya", "May Day"], "two on the same day");
assert.deepEqual(names("2028-01-15"), [], "not published yet");
assert.equal(notes.holidaysKnown(2028), false);

// Each note fits its day.
const advice = (iso) => notes.holidaysOn(iso)[0].advice;
assert.match(advice("2027-01-22"), /Alcohol sales stop on Poya days/);
assert.match(advice("2027-05-20"), /Vesak and the day after/);
assert.match(advice("2027-04-14"), /New Year/);
assert.match(advice("2027-12-25"), /Alcohol/);
assert.doesNotMatch(advice("2027-01-15"), /[Aa]lcohol/);

// Holidays here say nothing about a day spent abroad.
const flight = (day, from, to, until = day) => ({
  ...empty,
  id: day + from,
  type: "Flight",
  title: "Flight",
  day,
  until,
  from,
  to,
});
const trip = (more) => ({ ...blank, id: "t", name: "Trip", start: "2027-01-21", days: 5, ...more });
const away = trip({
  items: [
    flight(0, "Colombo (CMB)", "Singapore (SIN)"),
    flight(3, "Singapore (SIN)", "Colombo (CMB)"),
  ],
});
assert.deepEqual(
  [0, 1, 2, 3, 4].map((d) => notes.inSriLanka(away, d)),
  [true, false, false, true, true],
);
const arriving = trip({ items: [flight(1, "Dubai (DXB)", "Colombo (CMB)", 2)] });
assert.deepEqual(
  [0, 1, 2, 3].map((d) => notes.inSriLanka(arriving, d)),
  [false, true, true, true],
  "an overnight flight in",
);
assert.equal(notes.inSriLanka(trip({}), 1), true);
assert.equal(notes.inSriLanka(trip({ items: [flight(0, "", "")] }), 1), true);
assert.deepEqual(notes.tripHolidays(away, 1), []);
assert.equal(notes.tripHolidays(trip({}), 1)[0].name, "Duruthu Poya");

// The calendar offers the trip's own days and nothing else.
const guide = {
  origin: "colombo",
  stops: ["kandy", "ella"],
  party: "Couple",
  mode: "Car",
  pace: 2,
  request: "",
};
const planned = trip({
  guide,
  days: 4,
  items: [{ ...empty, id: "a", title: "Temple", day: 0 }],
});
const draw = (t, more) =>
  renderToStaticMarkup(
    createElement(Calendar, { trip: t, today: "2027-01-01", selected: 0, pick() {}, ...more }),
  );
const html = draw(planned);
const days = [...html.matchAll(/aria-label="(Day \d[^"]*)"/g)].map((m) => m[1]);
assert.deepEqual(days, [
  "Day 1, Thu 21 Jan 2027, Kandy, 1 plan",
  "Day 2, Fri 22 Jan 2027, Kandy, No plans yet, Duruthu Poya",
  "Day 3, Sat 23 Jan 2027, Ella, No plans yet",
  "Day 4, Sun 24 Jan 2027, Ella, No plans yet",
]);
assert.match(html, /January 2027/);
assert.match(html, /grid-column-start:5/, "1 January 2027 is a Friday");
assert.match(html, /Thai Pongal/, "the month's other holidays are listed");
assert.doesNotMatch(html, /Change dates/, "not for people looking at a shared trip");
assert.match(draw(planned, { changeDates() {} }), /Change dates/);

// Minimised, only the icon shows. Screen readers still hear the day and its holiday.
const Widget = require("../app/trips/trip-widget.tsx").default;
const small = (selected) =>
  renderToStaticMarkup(
    createElement(Widget, { trip: planned, today: "2027-01-01", selected, select() {} }),
  );
assert.match(small(-1), /aria-label="Trip calendar, Day 1, Thu 21 Jan 2027"/);
assert.equal(small(1).replace(/<[^>]*>/g, ""), "");
assert.match(small(1), /aria-label="[^"]*Duruthu Poya"/);
assert.doesNotMatch(small(1), /Minimise/);

// A trip over two months opens on the month of the day being looked at.
const long = trip({ start: "2027-01-30", days: 4 });
assert.match(draw(long), /January 2027/);
assert.match(draw(long, { selected: 2 }), /February 2027/);
assert.match(draw(trip({ start: "2028-03-01" })), /holidays for 2028 are not listed yet/);
console.log("trip calendar ok");
