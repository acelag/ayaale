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
const { distance, searchOffers } = require("../app/offer-search.ts");
const offer = (id, kind, city, district, category, room, meal, name = id) => ({
  id,
  kind,
  name,
  city,
  district,
  category,
  room,
  meal,
});
const offers = [
  offer("resort", "Stays", "Bentota", "Galle", "Beach", "Ocean view", "Breakfast included"),
  offer("villa", undefined, "Mirissa", "Matara", "Beach", "Private villa", "Half board"),
  offer("lodge", "Stays", "Nuwara Eliya", "Nuwara Eliya", "Hill country", "Suite", "Full board"),
  offer("fish", "Dining", "Negombo", "Gampaha", "Beach", "Seafood buffet", "Dinner"),
  offer("cafe", "Dining", "Kandy", "Kandy", "City", "High tea", "Scones", "Orchard Café Retreat"),
  offer("raft", "Day Outs", "Kitulgala", "Kegalle", "Hill country", "River rafting", "Lunch"),
  offer("swim", "Day Outs", "Hikkaduwa", "Galle", "Beach", "Pool day pass", "Lunch"),
];
const find = (text) => {
  const found = searchOffers(text, offers);
  return found && [...found].join(" ");
};
const expect = (cases) => {
  for (const [text, ids] of Object.entries(cases)) assert.equal(find(text), ids, text);
};

// Misspelt places, including a swapped letter, a sound-alike and a missing space.
expect({
  negambo: "fish",
  Nigombo: "fish",
  negmobo: "fish",
  candy: "cafe",
  benthota: "resort",
  hikaduwa: "swim",
  mirisa: "villa",
  nuwaraeliya: "lodge",
  "newara eliya": "lodge",
});
// Everyday words, alone and with a place.
expect({
  hotel: "resort villa lodge",
  hotels: "resort villa lodge",
  hotal: "resort villa lodge",
  "hotels in Galle": "resort",
  "restaurants near negambo": "fish",
  "things to do": "raft swim",
  "where to eat": "fish cafe",
  "beach hotel": "resort villa",
  "b&b": "resort",
  swimming: "swim",
  cafe: "cafe",
  villas: "villa",
  brekfast: "resort",
});
// Real places and other words are never "corrected" into something else.
expect({ matale: "", jaffna: "", diving: "", diver: "", golf: "", zzzz: "", constructor: "" });
expect({ matara: "villa", galle: "resort swim", kegalle: "raft" });
// Nothing worth searching for shows everything.
expect({ "": null, "  ": null, "offers in Sri Lanka": null, "&": null });
assert.deepEqual([...searchOffers("hotel", [])], []);

assert.equal(distance("kandy", "kandy"), 0);
assert.equal(distance("kadny", "kandy"), 1);
assert.equal(distance("", "abc"), 3);
console.log("offer search ok");
