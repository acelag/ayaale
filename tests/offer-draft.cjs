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
const kept = new Map();
global.localStorage = {
  getItem: (k) => kept.get(k) ?? null,
  setItem: (k, v) => void kept.set(k, v),
  removeItem: (k) => void kept.delete(k),
};
const { copyOf, face, forgetDraft, keepDraft, keptDraft, merge } = require("../app/admin/draft.ts");
const offer = { id: "a", room: "Sea view", rate: 100, views: 3, expires: 2000, starts: 500 };

// Each account has its own, and it lasts a week.
assert(keepDraft("one", { draft: offer, before: face(offer), photo: true }));
assert.equal(keptDraft("one").draft.room, "Sea view");
assert.equal(keptDraft("two"), null);
assert.equal(face(offer), face({ ...offer, views: 9 }), "guest views aren't a change");
assert.notEqual(face(offer), face({ ...offer, rate: 90 }));
const now = Date.now;
Date.now = () => now() + 8 * 86400000;
assert.equal(keptDraft("one"), null);
Date.now = now;
forgetDraft("one");
assert.equal(keptDraft("one"), null);
for (const bad of ["{", "3", '{"draft":{}}', "null"]) {
  kept.set("ayaale.offer.one", bad);
  assert.equal(keptDraft("one"), null);
}
localStorage.setItem = () => {
  throw Error("full");
};
assert.equal(keepDraft("one", { draft: offer, before: "", photo: false }), false);

// Changes made here go on top of the newest version, whoever changed the rest.
const before = { ...offer, enabled: true, contact: "old", version: "1" };
const latest = { ...before, enabled: false, contact: "new", rate: 80, views: 9, version: "2" };
assert.deepEqual(merge({ ...before, room: "Suite" }, before, latest), { ...latest, room: "Suite" });
assert.equal(merge({ ...before, rate: 90 }, before, latest).rate, 90);
assert.equal(face(before), face({ ...before, version: "2" }), "the offer itself is the same");

// A copy is a new offer, without what belongs to the first one.
const mine = { method: "phone", phone: "+94711111111", whatsapp: "" };
const theirs = { ...mine, phone: "+94722222222" };
const copy = copyOf({ ...offer, contact: theirs, enabled: false, test: true }, mine, 1000);
assert.deepEqual(copy, {
  id: "",
  room: "Sea view",
  rate: 100,
  enabled: true,
  starts: 0,
  expires: 2000,
  contact: theirs,
});
assert.equal(copyOf(offer, mine, 3000).expires, 0, "an ended offer needs a new date");
const sample = copyOf({ ...offer, sample: true, contact: theirs }, mine, 1000);
assert.equal(sample.contact, mine, "never a sample's number");
assert(!("sample" in sample));
console.log("Offer draft checks passed");
