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
const { cleanDeal, dealFor, percentOff } = require("../app/offer-price.ts");
const { price } = require("../app/card.tsx");
const { offerProblems } = require("../app/admin/offer-check.ts");
const { endAfter } = require("../app/admin/offer-date.tsx");
const { fit, tooBig } = require("../app/admin/photo.ts");
const { contactProblems } = require("../app/contact.ts");

// An exact price is kept, and the percentage never promises more than guests get.
assert.equal(percentOff(32000, 25000), 21);
assert.equal(percentOff(32000, 25600), 20);
assert.equal(percentOff(32000, 32000), 0);
assert.equal(percentOff(0, 10), 0);
assert.equal(price({ rate: 32000, discount: 21, deal: 25000 }), 25000);
assert.equal(price({ rate: 9999, discount: 15 }), 8499.15, "offers without one are as before");
for (const rate of [1999, 9995, 9999, 32000, 99999999])
  for (const p of [10, 20, 30, 40])
    assert(percentOff(rate, dealFor(rate, p)) >= p, rate + " at " + p + "%");
assert.equal(cleanDeal(100, undefined), undefined);
assert.equal(cleanDeal(100, 99), 99);
for (const bad of [100, 101, 0, -1, 50.5, "50", NaN]) assert.equal(cleanDeal(100, bad), null);
assert.equal(cleanDeal(32000, 31999), null, "less than 1% off");

// One-tap end dates end at 11:59 pm in Sri Lanka.
const at = (iso) => Date.parse(iso + "+05:30");
assert.equal(endAfter(at("2027-01-02T15:00"), { days: 14 }), at("2027-01-16T23:59"));
assert.equal(endAfter(at("2027-01-31T10:00"), { months: 1 }), at("2027-02-28T23:59"));
assert.equal(endAfter(at("2027-11-30T00:10"), { months: 3 }), at("2028-02-29T23:59"));
assert.equal(endAfter(at("2027-01-02T23:58"), { months: 1 }), at("2027-02-02T23:59"));

assert.deepEqual(fit(8000, 6000), [2000, 1500]);
assert.deepEqual(fit(900, 1200), [900, 1200]);
assert.deepEqual(fit(9000, 3), [2000, 1]);
assert(tooBig({ size: 0 }) && tooBig({ size: 60 * 1024 * 1024 }) && !tooBig({ size: 12e6 }));

assert.deepEqual(contactProblems({ method: "phone", phone: "0771234567", whatsapp: "" }), {
  phone: undefined,
  whatsapp: undefined,
});
assert.match(contactProblems({ method: "phone", phone: "12345", whatsapp: "" }).phone, /complete/);
assert.match(contactProblems({ method: "both", phone: "", whatsapp: "x" }).phone, /Enter a phone/);
assert(contactProblems().whatsapp && contactProblems().phone);

const now = at("2027-01-02T15:00");
const good = {
  id: "",
  kind: "Stays",
  name: "Test Villa",
  city: "Unawatuna",
  district: "Galle",
  category: "Beach",
  room: "Garden room",
  meal: "Half board",
  rate: 32000,
  deal: 25000,
  discount: 21,
  expires: now + 86400000,
  image: "",
  contact: { method: "phone", phone: "0771234567", whatsapp: "" },
};
const check = (patch, options) =>
  offerProblems({ ...good, ...patch }, { uploaded: true, now, ...options }).map((p) => p.field);
assert.deepEqual(check({}), []);
const empty = { room: "", rate: 0, deal: undefined, discount: 0, expires: 0, category: "" };
const all = offerProblems(
  { ...good, ...empty, name: "", district: "", city: "", contact: undefined },
  { uploaded: false, now },
);
assert.deepEqual(
  all.map((p) => p.field),
  [
    "room",
    "photo",
    "rate",
    "deal",
    "ends",
    "name",
    "district",
    "city",
    "area",
    "phone",
    "whatsapp",
  ],
);
assert.deepEqual(
  all.map((p) => p.step),
  [...all.map((p) => p.step)].sort(),
  "in the order the steps ask",
);
assert.deepEqual(check({ deal: 32000 }), ["deal"]);
assert.deepEqual(check({ deal: 31999 }), ["deal"]);
assert.deepEqual(check({ deal: undefined, discount: 20 }), [], "offers saved with a percentage");
assert.deepEqual(check({ image: "https://x" }, { uploaded: false, linkProblem: "No" }), ["link"]);
assert.deepEqual(check({ expires: now }), ["ends"]);
assert.deepEqual(check({ expires: now, enabled: false }), [], "a paused offer can have ended");
assert.deepEqual(check({ starts: now + 2 * 86400000 }), ["ends"]);
assert.deepEqual(check({ coordinates: "0,0" }), ["pin"]);
assert.deepEqual(check({ sold: { by: "package", guests: 0, nights: 0 } }), ["guests", "nights"]);
assert.deepEqual(check({ terms: { min: 5, max: 2 } }), ["terms"]);
console.log("Offer form checks passed");
