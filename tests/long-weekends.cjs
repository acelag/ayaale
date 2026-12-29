/* eslint-disable @typescript-eslint/no-require-imports -- Run standalone against the TypeScript modules. */
const assert = require("node:assert/strict");
const ts = require("typescript"),
  fs = require("node:fs");
require.extensions[".ts"] = (m, f) =>
  m._compile(
    ts.transpile(fs.readFileSync(f, "utf8"), {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    }),
    f,
  );
const w = require("../app/calendar/long-weekends.ts");
const { holidays, shortName } = require("../app/calendar/holidays.ts");
const { startDates } = require("../app/trips/start-dates.ts");
const { shift } = require("../app/trips/model.ts");

const all = w.longWeekends();
const at = (start, list = all) => list.find((x) => x.start === start);
const weekday = (d) => new Date(d).getUTCDay();

// Every result is a full run of days off with nothing missed at either end.
for (const mercantileOnly of [false, true]) {
  const dates = new Set(
    [2026, 2027].flatMap((y) =>
      holidays(y)
        .filter((e) => !mercantileOnly || e.mercantile)
        .map((e) => new Date(Date.UTC(y, e.month - 1, e.day)).toISOString().slice(0, 10)),
    ),
  );
  const off = (d) => [0, 6].includes(weekday(d)) || dates.has(d);
  const list = w.longWeekends(mercantileOnly);
  assert(list.length);
  for (const x of list) {
    assert(x.days >= 3 && x.names.length, x.start);
    for (let i = 0; i < x.days; i++) assert(off(shift(x.start, i)));
    assert.equal(shift(x.start, x.days - 1), x.end);
    assert(!off(shift(x.start, -1)) && !off(shift(x.end, 1)));
  }
  // Every Monday or Friday holiday belongs to one.
  for (const d of dates)
    if ([1, 5].includes(weekday(d)))
      assert(
        list.some((x) => x.start <= d && d <= x.end),
        d,
      );
}

// Known dates
const [next, after] = w.upcoming(all, "2026-12-28");
assert.deepEqual(
  [next.start, next.end, next.days, next.names, next.mercantile],
  ["2027-01-15", "2027-01-17", 3, ["Thai Pongal"], "all"],
);
assert.deepEqual([after.start, after.mercantile], ["2027-01-22", "none"]);
assert.deepEqual([at("2026-04-11").end, at("2026-04-11").days], ["2026-04-14", 4]);
assert.equal(at("2027-01-22", w.longWeekends(true)), undefined, "Poya days are not mercantile");
assert.equal(at("2026-12-25").names[0], "Christmas Day");

// Short names for the calendar days
assert.equal(shortName("Vesak Full Moon Poya"), "Vesak Poya");
assert.equal(shortName("Eid al-Fitr (Ramazan)"), "Eid al-Fitr");
assert.equal(shortName("May Day"), "May Day");

// Breaks that need one day of leave
const leave = w.upcoming(w.leaveBreaks(), "2027-01-01");
assert.deepEqual(
  leave.map((x) => [x.leave, x.start, x.end, x.days]),
  [
    ["2027-02-05", "2027-02-04", "2027-02-07", 4],
    ["2027-04-12", "2027-04-10", "2027-04-14", 5],
    ["2027-04-19", "2027-04-17", "2027-04-20", 4],
    ["2027-05-18", "2027-05-15", "2027-05-20", 6],
    ["2027-05-21", "2027-05-19", "2027-05-23", 5],
    ["2027-10-29", "2027-10-28", "2027-10-31", 4],
  ],
);
assert.deepEqual(
  w.upcoming(w.leaveBreaks(true), "2027-01-01").map((x) => x.leave),
  ["2027-02-05", "2027-04-12", "2027-05-21"],
);
assert.deepEqual([leave[0].mercantile, leave[3].mercantile], ["all", "some"]);
assert.equal(w.leaveLabel("2027-02-05"), "Fri 5 Feb");
for (const x of [...w.leaveBreaks(), ...w.leaveBreaks(true)]) {
  assert(x.days >= 4 && ![0, 6].includes(weekday(x.leave)), x.start);
  assert.equal(shift(x.start, x.days - 1), x.end);
}
assert.notEqual(w.breakKey(leave[3]), w.breakKey(at("2027-05-15")), "same start, other break");

// The calendar's address
const { calendarAddress, readCalendar } = require("../app/calendar/address.ts");
const today = "2026-12-29";
const open = (search) => readCalendar(new URLSearchParams(search), today);
const plain = { period: 11, annual: false, mercantileOnly: false, dates: "" };
assert.deepEqual(open(""), plain);
assert.equal(calendarAddress(plain, today), "/calendar");
for (const state of [
  { ...plain, period: 15 },
  { ...plain, period: 12, annual: true },
  { ...plain, annual: true, mercantileOnly: true },
  { ...plain, period: 13, chosen: leave[0] },
]) {
  const { chosen, ...rest } = state;
  const search = calendarAddress(state, today).split("?")[1];
  assert.deepEqual(open(search), { ...rest, dates: chosen ? w.breakKey(chosen) : "" }, search);
}
assert.equal(calendarAddress({ ...plain, period: 15 }, today), "/calendar?month=2027-04");
for (const bad of ["month=2027-13", "month=2031-01", "month=soon", "year=1999", "mercantile=yes"])
  assert.deepEqual(open(bad), plain, bad);
assert.equal(readCalendar(new URLSearchParams(), "2028-02-01").period, 23, "after the last year");

// Labels and countdown
assert.equal(w.rangeLabel(next), "Fri 15 – Sun 17 January 2027");
assert.equal(w.rangeLabel(next, true), "15 – 17 Jan 2027");
assert.equal(w.rangeLabel({ start: "2027-04-30", end: "2027-05-02" }, true), "30 Apr – 2 May 2027");
assert.equal(w.countdown(next, "2026-12-28"), "In 18 days");
assert.equal(w.countdown(next, "2027-01-14"), "Tomorrow");
assert.equal(w.countdown(next, "2027-01-16"), "Happening now");
assert.equal(w.upcoming(all, "2027-01-17")[0], next, "kept until its last day");
assert.equal(w.upcoming(all, "2027-01-18")[0], after);
assert.deepEqual(w.upcoming(all, "2028-01-01"), []);

// Trip links
const read = (link) => startDates(link.slice(link.indexOf("#")));
assert.deepEqual(read(w.planLink(next, "2026-12-28")), { start: "2027-01-15", days: 3 });
assert.deepEqual(read(w.planLink(next, "2027-01-16")), { start: "2027-01-16", days: 2 });
for (const bad of [
  "",
  "#trip=abc",
  "#start=2027-02-31&days=3",
  "#start=2027-99-99&days=3",
  "#start=soon&days=3",
  "#start=2027-01-15",
  "#start=2027-01-15&days=0",
  "#start=2027-01-15&days=31",
  "#start=2027-01-15&days=1.5",
])
  assert.equal(startDates(bad), undefined, bad);
console.log("Long weekend tests passed");
