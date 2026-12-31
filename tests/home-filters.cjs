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
require.cache[require.resolve("../app/card.tsx")] = {
  loaded: true,
  exports: { kinds: ["Stays", "Dining", "Day Outs"] },
};
const { readFilters, withFilters } = require("../app/filters.ts");
const read = (search) => readFilters(new URLSearchParams(search));
const home = "https://ayaale.com/";
const plain = {
  type: "All",
  meal: "",
  area: "All offers",
  sort: "Ending soon",
  q: "",
  dates: "",
  guests: "",
  show: "12",
};

// Unknown values are ignored, and meal plans only apply to stays.
assert.deepEqual(read(""), plain);
assert.deepEqual(read("type=Nope&meal=x&area=Moon&sort=toString"), plain);
assert.equal(read("type=Dining&meal=Half+board").meal, "");
assert.equal(read("type=Stays&meal=Half+board").meal, "Half board");
assert.equal(read("q=" + "a".repeat(500)).q.length, 100);

// Filters survive a trip through the address, and defaults keep it short.
const picked = {
  type: "Stays",
  meal: "Half board",
  area: "Hill country",
  sort: "Lowest price",
  q: "tea & view",
  dates: "2027-01-15_2027-01-17",
  guests: "8",
  show: "24",
};
assert.deepEqual(readFilters(new URL(withFilters(home, picked)).searchParams), picked);
assert.equal(withFilters(withFilters(home, picked), plain), home);

// Dates must be real, in order and not too far apart.
assert.equal(read("dates=weekend").dates, "weekend");
for (const bad of ["x", "2027-02-30_2027-03-01", "2027-01-17_2027-01-15", "2027-01-01_2027-12-31"])
  assert.equal(read("dates=" + bad).dates, "");

for (const bad of ["0", "-2", "1000", "x", "2.5"]) assert.equal(read("guests=" + bad).guests, "");

// "Show more" survives Back, and any other change starts the list again.
for (const bad of ["0", "-5", "1e3", "99999", "x"]) assert.equal(read("show=" + bad).show, "12");
assert.equal(withFilters(home + "?type=Stays", { show: "24" }), home + "?type=Stays&show=24");
assert.equal(withFilters(home + "?show=24", { type: "Dining" }), home + "?type=Dining");
assert.equal(withFilters(home + "?show=24", { district: ["Galle"] }), home + "?district=Galle");

// Everything else in the address stays.
const mixed = withFilters(home + "?saved=1&district=Galle#offers", { type: "Dining" });
assert.equal(mixed, home + "?saved=1&district=Galle&type=Dining#offers");
assert.equal(
  withFilters(home + "?district=Galle&q=pool", { district: ["Kandy", "Matara"] }),
  home + "?q=pool&district=Kandy&district=Matara",
);

// Saved offers live in the browser between visits.
const store = () => {
  const map = new Map();
  return { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => void map.set(k, v) };
};
global.window = new EventTarget();
global.localStorage = store();
global.sessionStorage = store();
const { noteEnded, parse, savedIds, toggleSaved } = require("../app/saved.ts");
assert.deepEqual(parse("nope"), []);
assert.deepEqual(parse('{"a":1}'), []);
assert.deepEqual(parse('["1",2,"1",null,"3"]'), ["1", "3"]);

// Offers saved by the earlier version move over with the next change.
sessionStorage.setItem("ayaale.saved", '["4","7"]');
assert.deepEqual(savedIds(), ["4", "7"]);
toggleSaved("9");
assert.equal(localStorage.getItem("ayaale.saved"), '["4","7","9"]');
toggleSaved("4");
assert.deepEqual(savedIds(), ["7", "9"]);

// An offer that is over is noted, not forgotten.
noteEnded(["7"]);
assert.equal(localStorage.getItem("ayaale.saved.ended"), '["9"]');
assert.deepEqual(savedIds(), ["7", "9"]);

// Removing everything does not bring the old list back.
toggleSaved("7");
toggleSaved("9");
assert.deepEqual(savedIds(), []);

// Blocked storage still works until the page closes.
localStorage.setItem = () => {
  throw Error("blocked");
};
toggleSaved("2");
assert.deepEqual(savedIds(), ["2"]);

// Signed in, people have a list of their own, kept with the account.
const { openSaved } = require("../app/saved.ts");
(async () => {
  global.localStorage = store();
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const account = { kamal: ["1", "2"], sara: [] };
  let signedIn = "kamal",
    online = true;
  global.fetch = async (_, { method, body } = {}) => {
    if (!online) throw Error("offline");
    if (method === "PUT") {
      const data = JSON.parse(body);
      if (data.account !== signedIn) return new Response(null, { status: 409 });
      account[signedIn] = data.ids;
    }
    return Response.json({ account: signedIn, ids: account[signedIn] });
  };
  toggleSaved("9");
  await openSaved("kamal");
  assert.deepEqual(savedIds().sort(), ["1", "2", "9"], "what a guest saved comes along");
  await wait(500);
  assert.deepEqual(
    account.kamal,
    ["1", "2", "9"].filter((n) => savedIds().includes(n)),
  );
  signedIn = "sara";
  await openSaved("sara");
  assert.deepEqual(savedIds(), [], "someone else on this phone starts with their own");
  toggleSaved("7");
  await wait(500);
  assert.deepEqual([account.sara, account.kamal.length], [["7"], 3]);
  // Removed on another device.
  await openSaved("");
  assert.deepEqual(savedIds(), []);
  account.sara = [];
  await openSaved("sara");
  assert.deepEqual(savedIds(), []);
  // Saved without a connection, and sent later.
  online = false;
  toggleSaved("5");
  await wait(500);
  await openSaved("");
  online = true;
  await openSaved("sara");
  assert.deepEqual(savedIds(), ["5"]);
  await wait(500);
  assert.deepEqual(account.sara, ["5"]);
  console.log("home filters and saved offers ok");
})();
