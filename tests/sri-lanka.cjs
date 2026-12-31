/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS test harness loads TypeScript with mocked dependencies. */
// Run with node tests/sri-lanka.cjs. No API key or network required.
const assert = require("node:assert/strict");
const ts = require("typescript"),
  fs = require("node:fs"),
  Module = require("node:module");
require.extensions[".ts"] = (m, file) =>
  m._compile(
    ts.transpile(fs.readFileSync(file, "utf8"), {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    }),
    file,
  );
const { cities, resolve, spots } = require("../app/trips/sri-lanka.ts");
const { valid } = require("../app/trips/model.ts");
const { foundation, generateDay, spent, status } = require("../app/trips/discovery.ts");
for (const c of cities)
  for (const spelling of [c.name, c.si, c.ta, ...c.keys]) assert.equal(resolve(spelling).id, c.id);
assert.equal(resolve("NuwaraEliya").id, "nuwara-eliya");
assert(!resolve("Bangkok"));
// Generated days leave time to travel between plans, so they open without timing warnings.
const { schedule } = require("../app/trips/schedule.ts");
const { samples, makeSample } = require("../app/trips/samples.ts");
const late = (trip) =>
  Array.from({ length: trip.days }, (_, day) =>
    schedule(
      trip.items.filter((i) => i.day === day),
      trip.guide.mode,
    ),
  ).flatMap((s) => s.warnings);
for (const s of samples) {
  const trip = makeSample(s);
  assert.deepEqual(late(trip), [], s.name);
  assert(
    trip.items.some((i) => i.type === "Activity"),
    s.name,
  );
}
// Suggested hotels are left before the 07:00 journey to the next town, on the last day too.
for (const [stops, days, ends] of [
  [["kandy", "ella"], 3, ["06:30"]],
  [["kandy", "ella"], 4, ["06:30", "10:00"]],
  [["galle"], 2, ["10:00"]],
]) {
  const g = { origin: "colombo", stops, party: "Solo", mode: "Car", pace: 2, request: "" };
  const plan = foundation(g, "2027-01-10", days, 1, 0, []);
  const stays = plan.items.filter((i) => i.type === "Stay");
  assert.deepEqual(
    stays.map((i) => i.end),
    ends,
  );
}
const guide = {
  origin: "colombo",
  stops: ["kandy", "ella", "galle"],
  party: "Family",
  mode: "Car",
  pace: 2,
  request: "avoid long walks",
};
const t = foundation(guide, "2027-01-10", 5, 3, 120000, ["Family"]);
for (let d = 0; d < 5; d++) t.items = generateDay(t, d);
assert(valid(JSON.parse(JSON.stringify(t))));
assert.equal(status(t, "2027-01-13"), "Ongoing");
assert(!valid({ ...t, guide: { ...guide, stops: ["bangkok"] } }));
for (const field of ["done", "locked", "booked", "confirmed", "spent"]) {
  const protectedPlan = {
    ...t.items[0],
    type: "Activity",
    day: 2,
    until: 2,
    [field]: field === "spent" ? 100 : true,
  };
  const trip = { ...t, items: [...t.items, { ...protectedPlan, id: "protected" }] };
  const revised = generateDay(trip, 2, "Make this more relaxing");
  assert.deepEqual(
    revised.filter((i) => i.day !== 2),
    trip.items.filter((i) => i.day !== 2),
  );
  assert(revised.includes(trip.items.at(-1)));
  if (field === "spent") assert.equal(spent(trip), 100);
}
for (const c of cities)
  for (const mode of ["Car", "Train", "Bus", "Van", "Tuk-tuk"]) {
    const trip = foundation({ ...guide, mode, stops: [c.id] }, "2027-01-10", 3, 2, 50000, []);
    for (let d = 0; d < 3; d++) trip.items = generateDay(trip, d);
    assert(valid(trip));
    assert.deepEqual(late(trip), [], c.name + " by " + mode);
    assert(trip.items.every((i) => Number(i.time.slice(0, 2)) < 24));
  }
// Beach towns use the sights within a day trip, and other towns keep to their own.
const { inReach } = require("../app/trips/sri-lanka.ts");
const reached = (id) => spots.filter((x) => inReach(id, x)).map((x) => x.area);
assert(reached("unawatuna").includes("galle") && !reached("unawatuna").includes("ella"));
assert.deepEqual([...new Set(reached("galle"))], ["galle"]);
assert.equal(reached("jaffna").length, 0);
const quiet = foundation({ ...guide, stops: ["jaffna"] }, "2027-01-10", 2, 2, 0, []);
assert(
  generateDay(quiet, 1, "", undefined, [], true).some((i) => i.title === "Free time in Jaffna"),
);
console.log(
  "Passed catalogue, " + cities.length * 5 + " route scenarios, spending and day isolation",
);
let user = null,
  order = [];
const loader = Module._load;
Module._load = function (id, ...args) {
  if (id === "../../../account/session") return { member: async () => user };
  if (id === "../../../gate") return { allowed: () => true, settings: async () => ({}) };
  return loader.call(this, id, ...args);
};
process.env.NODE_ENV = "test";
process.env.OPENAI_API_KEY = "mock";
global.fetch = async () =>
  Response.json({
    status: "completed",
    output: [
      { type: "message", content: [{ type: "output_text", text: JSON.stringify({ order }) }] },
    ],
  });
const { POST } = require("../app/api/trips/generate/route.ts");
function request(patch = {}) {
  const body = JSON.stringify({
    guide,
    people: 3,
    prefs: [],
    request: "",
    budget: 10000,
    spent: 500,
    days: 5,
    start: t.start,
    day: 2,
    schedule: [],
    ...patch,
  });
  return POST(
    new Request("http://localhost/api/trips/generate", {
      method: "POST",
      headers: {
        origin: "http://localhost",
        host: "localhost",
        "content-type": "application/json",
        "content-length": String(Buffer.byteLength(body)),
      },
      body,
    }),
  );
}
(async () => {
  assert.equal((await request()).status, 401);
  user = { value: "test" };
  assert.equal((await request({ day: 5 })).status, 400);
  order = ["unknown"];
  assert.equal((await request()).status, 502);
  order = spots.filter((s) => s.area === "ella").map((s) => s.id);
  assert.equal((await request()).status, 200);
  assert.equal((await request()).status, 429);
  console.log("Passed authentication, schema checks, mock AI and quota");
})();
