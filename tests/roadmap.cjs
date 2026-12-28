/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS test harness loads TypeScript with mocked dependencies. */
const assert = require("node:assert/strict");
const ts = require("typescript"),
  fs = require("node:fs");
require.extensions[".ts"] = (m, file) =>
  m._compile(
    ts.transpile(fs.readFileSync(file, "utf8"), {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    }),
    file,
  );
const { tasks, validProgress } = require("../app/roadmap.ts");
const { schedule, offlineCopy } = require("../app/trips/schedule.ts");
assert.equal(new Set(tasks).size, 17);
assert(validProgress({ travel: "Completed", closing: "In progress", feedback: "To do" }));
for (const input of [null, [], { travel: "later" }, { unknown: "Completed" }])
  assert(!validProgress(input));
const first = {
  title: "Lunch",
  type: "Food",
  time: "12:00",
  end: "13:00",
  day: 0,
  until: 0,
  fromPin: [7.29, 80.63],
  cost: 1200,
};
const visit = {
  ...first,
  title: "Museum",
  type: "Activity",
  time: "13:15",
  end: "14:15",
  closes: "13:45",
  travel: 20,
  parking: 10,
  address: "1 Lake Road",
  phone: "12345",
  fromPin: [7.3, 80.68],
};
const result = schedule([visit, first]);
assert.match(result.warnings[0], /15 more min/);
assert.match(result.warnings[1], /Start by 12:45/);
assert.equal(
  schedule([first, { ...visit, time: "13:30", end: "14:30", closes: "14:30" }]).warnings.length,
  0,
);
assert.match(schedule([first, { ...visit, travel: undefined }]).journeys[0], /straight-line/);
const copy = offlineCopy(
  { name: "Kandy", start: "2026-12-28", days: 1, items: [visit, first] },
  new Date("2026-12-28T10:00:00Z"),
);
for (const part of ["15:30", "1 Lake Road", "12345", "13:45", "14:15"]) assert(copy.includes(part));
console.log("Passed roadmap statuses, visit timing, travel buffers and offline copy.");
async function checkRoads() {
  const { drivingRoute, roadTimes } = require("../app/trips/roads.ts");
  const fetchOriginal = global.fetch;
  const storage = new Map();
  global.window = {
    sessionStorage: {
      getItem: (key) => storage.get(key),
      setItem: (key, value) => storage.set(key, value),
    },
  };
  const next = {
    ...visit,
    time: "13:30",
    end: "14:30",
    closes: "14:35",
    travel: undefined,
    parking: 0,
  };
  const pair = [first, next];
  const pins = [first.fromPin, next.fromPin, [7.32, 80.68]];
  const before = schedule(pair, "Car", roadTimes.get());
  assert.equal(before.missing.length, 1);
  assert.equal(before.warnings.length, 0);
  let updated = false;
  const stop = roadTimes.subscribe(() => {
    updated = true;
  });
  try {
    global.fetch = async () =>
      Response.json({
        code: "Ok",
        routes: [
          {
            distance: 19000,
            duration: 3000,
            geometry: { coordinates: pins.map(([lat, lon]) => [lon, lat]) },
            legs: [
              { distance: 15000, duration: 2401 },
              { distance: 4000, duration: 599 },
            ],
          },
        ],
      });
    await drivingRoute(pins, new AbortController().signal);
    assert(updated);
    const roads = roadTimes.get();
    delete require.cache[require.resolve("../app/trips/roads.ts")];
    const reloaded = require("../app/trips/roads.ts").roadTimes.get();
    assert.deepEqual(schedule(pair, "Car", reloaded), schedule(pair, "Car", roads));
    const after = schedule(pair, "Car", roads);
    assert.equal(after.missing.length, 0);
    assert.match(after.warnings.join(" "), /11 more min.*closes at/);
    assert.match(after.journeys[0], /41 min.*15.0 km by road/);
    assert.equal(schedule([first, { ...next, travel: 5 }], "Car", roads).warnings.length, 0);
    assert.match(schedule(pair, "Train", roads).journeys[0], /straight-line/);
    const reversed = [
      { ...first, fromPin: next.fromPin },
      { ...next, fromPin: first.fromPin },
    ];
    assert.equal(schedule(reversed, "Van", roads).missing.length, 1);
    assert.match(
      offlineCopy({ name: "Kandy", days: 1, start: "2027-01-01", items: pair }, new Date(), roads),
      /15.0 km by road/,
    );
    global.fetch = async () => new Response(null, { status: 503 });
    await assert.rejects(drivingRoute([pins[1], pins[0]], new AbortController().signal));
    assert.match(schedule(reversed, "Van", roadTimes.get()).journeys[0], /rough estimate/);
    console.log(
      "Passed road timings, direction, warnings, manual override, offline export and fallback.",
    );
  } finally {
    stop();
    global.fetch = fetchOriginal;
    delete global.window;
  }
}
checkRoads().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
