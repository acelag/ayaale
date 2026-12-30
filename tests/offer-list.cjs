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
const { matching, noMatches, rescue } = require("../app/offer-list.ts");
const offer = (id, kind, category, district, meal = "") => ({ id, kind, category, district, meal });
const offers = [
  offer("a", "Stays", "Hill country", "Kandy", "Half board"),
  offer("b", undefined, "Beach", "Galle", "Breakfast included"),
  offer("c", "Dining", "City", "Colombo"),
  offer("d", "Day Outs", "Beach", "Galle"),
];
const all = { type: "All", meal: "", area: "All offers", district: [], found: null };
const ids = (wanted, ...without) =>
  matching(offers, { ...all, ...wanted }, ...without).map((h) => h.id);

assert.deepEqual(ids({}), ["a", "b", "c", "d"]);
// Offers from before types existed count as stays.
assert.deepEqual(ids({ type: "Stays" }), ["a", "b"]);
assert.deepEqual(ids({ type: "Stays", meal: "Half board" }), ["a"]);
assert.deepEqual(ids({ area: "Beach", found: new Set(["a", "d"]) }), ["d"]);
assert.deepEqual(ids({ district: ["Galle", "Kandy"] }), ["a", "b", "d"]);
// Counts leave out their own filter and keep the rest.
assert.deepEqual(ids({ type: "Dining", area: "Beach" }, "type"), ["b", "d"]);
assert.deepEqual(ids({ type: "Dining", district: ["Kandy"] }, "district"), ["c"]);

const cityDayOuts = { ...all, type: "Day Outs", area: "City" };
assert.equal(noMatches(cityDayOuts, ""), "No day outs in the city.");
assert.deepEqual(rescue(offers, cityDayOuts), { part: "area", label: "All areas", count: 1 });
const ellaInGalle = { ...all, district: ["Galle"], found: new Set(["a"]) };
assert.equal(noMatches(ellaInGalle, " Ella "), "No offers in Galle match “Ella”.");
assert.equal(rescue(offers, ellaInGalle).part, "district");
assert.equal(
  noMatches({ ...all, type: "Stays", meal: "Half board", district: ["Galle", "Jaffna"] }, "", true),
  "No saved stays with half board in the 2 districts you chose.",
);
// Nothing to suggest when no single filter is to blame.
assert.equal(rescue(offers, { ...cityDayOuts, found: new Set() }), undefined);
console.log("Offer list checks passed");
