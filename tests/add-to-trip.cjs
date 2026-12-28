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
const { blank, empty, valid } = require("../app/trips/model.ts");
const { foundation } = require("../app/trips/discovery.ts");
const a = require("../app/trips/additions.ts");
const { loadTrips, storeTrip } = require("../app/trips/storage.ts");

const start = "2031-01-10";
const trip = { ...blank, id: "t", name: "Trip", start, days: 4, people: 2 };
const rock = {
  place: {
    id: "sigiriya-sigiriya-rock-fortress",
    name: "Sigiriya Rock Fortress",
    category: "Heritage",
    town: "Sigiriya",
    lat: 7.957,
    lng: 80.76,
  },
};
const offer = (extra) => ({
  offer: {
    id: "o",
    name: " Lake Inn ",
    city: "Kandy",
    rate: 1000,
    discount: 25,
    expires: Date.parse("2030-12-31T18:00:00Z"),
    ...extra,
  },
});
const pick = { day: 1, nights: 2, time: "09:00" };

// What is added
let item = a.buildItem(trip, rock, pick);
assert.deepEqual(
  [item.type, item.day, item.until, item.cost, item.end, item.booked],
  ["Activity", 1, 1, 9000, "11:00", false],
);
assert.deepEqual(item.fromPin, [7.957, 80.76]);
item = a.buildItem(trip, offer(), pick);
assert.deepEqual(
  [item.type, item.title, item.day, item.until, item.cost, item.from],
  ["Stay", "Lake Inn", 1, 3, 1500, "Kandy"],
);
assert(item.fromPin && !item.booked && !item.confirmed);
item = a.buildItem(trip, offer({ coordinates: "7.28,80.65" }), pick);
assert.deepEqual([item.from, ...item.fromPin], ["Lake Inn, Kandy", 7.28, 80.65]);
assert.equal(a.buildItem(trip, offer({ kind: "Dining" }), pick).type, "Food");
item = a.buildItem(trip, offer({ kind: "Day Outs" }), pick);
assert.deepEqual([item.type, item.cost], ["Activity", 1500], "per person, for both travellers");
assert.equal(a.buildItem(trip, offer({ kind: "Day Outs" }), { ...pick, time: "22:30" }).end, "");
assert(valid(a.addItem(trip, item)));

// Days and nights
assert.deepEqual(a.openDays(trip, rock, "2031-01-12"), [2, 3], "no past days");
assert.deepEqual(a.openDays(trip, offer(), start), [0, 1, 2], "no night after the last day");
assert.deepEqual(a.openDays({ ...trip, days: 1 }, offer(), start), []);
const stay = { ...empty, id: "s", type: "Stay", title: "My hotel", day: 1, until: 2, cost: 100 };
const held = { ...trip, items: [stay] };
assert.deepEqual(
  [0, 1, 2].map((d) => a.nightsFrom(held, d)),
  [1, 0, 1],
);
assert.throws(() => a.addItem(held, a.buildItem(held, offer(), pick)), /already have a hotel/);
assert.throws(() => a.addItem({ ...trip, days: 2 }, a.buildItem(trip, offer(), pick)), /shorter/);

// Suggested hotels give way, and keep the nights that were not taken
const plan = foundation(
  { origin: "colombo", stops: ["kandy"], party: "Couple", mode: "Car", pace: 2, request: "" },
  start,
  5,
  2,
  0,
  [],
);
const suggestion = plan.items.find((i) => i.type === "Stay");
assert.deepEqual([suggestion.day, suggestion.until], [0, 4]);
item = a.buildItem(plan, offer(), { day: 1, nights: 2, time: "" });
assert(a.replacesSuggestion(plan, item));
const swapped = a.addItem(plan, item);
assert(valid(swapped));
assert.deepEqual(
  swapped.items
    .filter((i) => i.type === "Stay")
    .map((i) => [i.day, i.until, i.cost])
    .sort((x, y) => x[0] - y[0]),
  [
    [0, 1, suggestion.cost / 4],
    [1, 3, 1500],
    [3, 4, suggestion.cost / 4],
  ],
);
assert.equal(
  plan.items.find((i) => i.type === "Stay"),
  suggestion,
  "original is untouched",
);
for (const change of [
  { booked: true },
  { confirmed: true },
  { locked: true },
  { done: true },
  { spent: 5 },
  { title: "My own hotel" },
  { notes: "Window room" },
]) {
  const mine = { ...plan, items: [{ ...suggestion, ...change }] };
  assert.equal(a.nightsFrom(mine, 1), 0, JSON.stringify(change) + " is never replaced");
}

// Times
assert.equal(a.suggestTime(trip, rock, 0), "09:00");
const busy = { ...trip, items: [{ ...a.buildItem(trip, rock, pick), title: "Walk" }] };
const free = a.suggestTime(busy, rock, 1);
assert(free >= "11:00", free);
assert.deepEqual(a.clashes(busy, a.buildItem(busy, rock, { ...pick, time: free })), []);
assert(a.clashes(busy, a.buildItem(busy, rock, { ...pick, time: "10:00" })).length);

assert.equal(a.bestDay(trip, rock, [0, 1]), 0);
const full = { ...rock.place, name: "All day" };
const packed = {
  ...trip,
  items: [{ ...a.buildItem(trip, { place: full }, { ...pick, day: 0 }), end: "18:00" }],
};
assert.equal(a.suggestTime(packed, rock, 0), "09:00", "no evening visits");
assert.equal(a.bestDay(packed, rock, [0, 1, 2]), 1, "skips the busy day");
assert.equal(a.bestDay(packed, rock, [0]), 0);
assert.equal(a.bestDay(packed, offer(), [0, 1]), 0, "stays do not depend on the time");
assert.equal(a.bestDay(packed, rock, []), undefined);

// Offer dates
const old = offer().offer;
assert.match(a.outsideOffer(trip, item, old), /price may be different/);
assert.equal(
  a.outsideOffer({ ...trip, start: "2030-12-29" }, { ...item, day: 1, until: 3 }, old),
  "",
);
assert.equal(a.outsideOffer(trip, item), "");

// Saving
(async () => {
  const add = (t) => a.addItem(t ?? trip, a.buildItem(t ?? trip, rock, pick));
  let stored = null;
  let full = false;
  globalThis.localStorage = {
    getItem: () => stored,
    setItem: (_, v) => {
      if (full) throw Error("full");
      stored = v;
    },
  };
  await storeTrip(undefined, "", add);
  assert.equal(JSON.parse(stored).length, 1);
  const saved = await storeTrip(undefined, "t", add);
  assert.deepEqual([saved.items.length, saved.revisions[0].items.length], [2, 1]);
  await assert.rejects(storeTrip(undefined, "gone", add), /no longer edit/);
  full = true;
  await assert.rejects(storeTrip(undefined, "t", add), /could not save/);
  full = false;
  for (const bad of ["{broken", '[{"id":1}]', "{}"]) {
    stored = bad;
    await assert.rejects(storeTrip(undefined, "", add), /Could not read/);
    assert.equal(stored, bad, "unreadable trips are never overwritten");
  }

  const other = { ...trip, id: "other" };
  const mate = { ...trip, id: "shared:e" };
  const look = { ...trip, id: "shared:v" };
  const access = (id, role) => ({ id, role, trip: "shared:" + id, owner: "friend", revision: "f" });
  let status = 200;
  let sent;
  globalThis.fetch = async (_, init) => {
    if (init.method) {
      sent = { method: init.method, ...JSON.parse(init.body) };
      return new Response("{}", { status });
    }
    return Response.json(
      {
        plans: [other, trip],
        shared: [mate, look],
        revision: "mine",
        access: [access("e", "Editor"), access("v", "Viewer")],
      },
      { status },
    );
  };
  assert.deepEqual([...(await loadTrips("me")).viewOnly], ["shared:v"]);
  await storeTrip("me", "t", add);
  assert.deepEqual(
    [sent.method, sent.account, sent.revision, ...sent.plans.map((p) => p.id + p.items.length)],
    ["PUT", "me", "mine", "other0", "t1"],
    "other trips are kept and shared trips are not copied",
  );
  await storeTrip("me", "", (t) => ({ ...add(t), id: "new" }));
  assert.deepEqual(
    sent.plans.map((p) => p.id),
    ["new", "other", "t"],
  );
  await storeTrip("me", "shared:e", add);
  assert.deepEqual(
    [sent.method, sent.action, sent.owner, sent.team, sent.revision, sent.plan.items.length],
    ["POST", "edit", "friend", "e", "f", 1],
  );
  sent = undefined;
  await assert.rejects(storeTrip("me", "shared:v", add), /no longer edit/);
  assert.equal(sent, undefined, "viewers send nothing");
  status = 401;
  await assert.rejects(loadTrips("me"), /Sign in again/);
  const read = globalThis.fetch;
  for (const [code, message] of [
    [409, /changed just now/],
    [403, /can't save/],
    [503, /Could not save/],
  ]) {
    globalThis.fetch = (url, init) => {
      status = init.method ? code : 200;
      return read(url, init);
    };
    await assert.rejects(storeTrip("me", "t", add), message);
  }
  globalThis.fetch = async (url, init) => {
    if (init.method) throw Error("offline");
    status = 200;
    return read(url, init);
  };
  await assert.rejects(storeTrip("me", "t", add), /Could not confirm/);
  console.log("Add to trip tests passed");
})();
