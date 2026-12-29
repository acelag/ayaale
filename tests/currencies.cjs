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
const {
  arrange,
  clean,
  defaults,
  format,
  group,
  nameOf,
  quickAmounts,
  replace,
  search,
  typed,
} = require("../app/currency-converter/currencies.ts");

// Rupees are always in the main pair, including lists saved by the earlier page.
assert.deepEqual(arrange(defaults), defaults);
assert.deepEqual(arrange(["USD", "MYR", "LKR", "THB"]), ["USD", "LKR", "MYR", "THB"]);
assert.deepEqual(arrange(["USD", "MYR"]), ["USD", "LKR", "MYR"], "rupees had been removed");
assert.deepEqual(arrange(["LKR", "USD", "USD", "THB"]), ["LKR", "USD", "THB"]);
assert.deepEqual(arrange(["LKR"]), defaults);
// Changing the visitor's currency
assert.deepEqual(replace(["LKR", "USD", "GBP"], "GBP"), ["LKR", "GBP", "USD"]);
assert.deepEqual(replace(["USD", "LKR", "GBP"], "JPY"), ["JPY", "LKR", "GBP"]);
// Starting from a currency listed below
const start = (codes, c) => arrange([c, ...replace(codes, c)]);
assert.deepEqual(start(["LKR", "USD", "GBP"], "GBP"), ["GBP", "LKR", "USD"]);
assert.deepEqual(start(["USD", "LKR", "GBP", "EUR"], "EUR"), ["EUR", "LKR", "GBP", "USD"]);
// Quick amounts
assert.deepEqual(quickAmounts("LKR", 333), [1000, 5000, 10000, 50000]);
assert.deepEqual(quickAmounts("USD", 1), [10, 50, 100, 500]);
assert.deepEqual(quickAmounts("KWD", 0.3), [10, 50, 100, 500]);
assert.deepEqual(quickAmounts("INR", 90), [1000, 5000, 10000, 50000]);
assert.deepEqual(quickAmounts("GBP"), [10, 50, 100, 500], "before rates load");
// Values for the amount box
assert.equal(typed(33335.5399), "33335.54");
assert.equal(typed(100.001), "100");
assert.equal(typed(0.0029998), "0.003");
assert.equal(typed(0), "0");
assert.equal(typed(0.0000003), "0.0000003");
// Large amounts drop the cents
assert.deepEqual([2592044.32, 99999.5, 30, 0.00023456, 0].map(format), [
  "2,592,044",
  "99,999.50",
  "30.00",
  "0.0002346",
  "0.00",
]);
// Reading and grouping amounts
assert.deepEqual(["", ".", ".5", "0", "1000", "1234567.891", "12."].map(group), [
  "",
  ".",
  ".5",
  "0",
  "1,000",
  "1,234,567.891",
  "12.",
]);
for (const [text, want] of [
  ["1,0000", "10000"],
  ["1,00", "100"],
  ["007", "7"],
  ["0.50", "0.50"],
  ["1.2.3", "1.23"],
  ["abc", ""],
])
  assert.equal(clean(text), want, text);
for (const [text, want] of [
  ["LKR 25,000.50", "25000.50"],
  ["1.000,50", "1000.50"],
  ["12,5", "12.5"],
  ["25,000", "25000"],
  ["1,234,567", "1234567"],
  [" 1 500 ", "1500"],
])
  assert.equal(clean(text, true), want, "pasted " + text);
// Search
const all = ["USD", "EUR", "GBP", "GGP", "ISK", "CHF", "INR", "IDR", "AUD", "CAD", "UYU", "CNH"];
assert.equal(nameOf("GGP"), "Guernsey Pound");
assert.deepEqual(search(all, "eur"), ["EUR"]);
assert.deepEqual(search(all, "pound"), ["GBP", "GGP"]);
assert.deepEqual(search(all, "krona"), ["ISK"], "accents are optional");
assert.deepEqual(search(all, "Germany"), ["EUR"]);
assert.deepEqual(search(all, "us")[0], "USD");
assert.deepEqual(search(all, "in")[0], "INR");
assert.deepEqual(search(all, "canadian dollar"), ["CAD"]);
assert.deepEqual(search(all, "offshore"), ["CNH"]);
assert.deepEqual(search(all, "zzz"), []);
assert.equal(search(all, " ").length, all.length);
// The page's address
const { converterAddress, readConverter } = require("../app/currency-converter/address.ts");
const open = (search) => readConverter(new URLSearchParams(search));
assert.equal(converterAddress("10000", "LKR", "USD"), "/currency-converter");
for (const [amount, from, to] of [
  ["16575", "LKR", "GBP"],
  ["29.98", "USD", "LKR"],
  ["0.0000003", "JPY", "LKR"],
])
  assert.deepEqual(open(converterAddress(amount, from, to).split("?")[1]), {
    amount,
    pair: [from, to],
  });
assert.equal(
  converterAddress("12.", "LKR", "GBP"),
  "/currency-converter?amount=12&from=LKR&to=GBP",
);
assert.equal(converterAddress("", "LKR", "GBP"), "/currency-converter?from=LKR&to=GBP");
assert.deepEqual(open("amount=16575.5"), { amount: "16575.5", pair: undefined });
for (const bad of [
  "",
  "amount=-5",
  "amount=1e9",
  "amount=9999999999999999",
  "amount=lots",
  "from=USD&to=GBP",
  "from=LKR&to=LKR",
  "from=LKR",
  "from=lkr&to=<b>",
])
  assert.deepEqual(open(bad), { amount: "", pair: undefined }, bad);

// Prices beside offers
const { about, due, perRupee, valid } = require("../app/currency-converter/rates.ts");
assert.deepEqual(
  [49.7, 1234.5, 9.996, 5.277, 0.3, 0.0012].map((n) => about(n, "USD")),
  ["USD 50", "USD 1,235", "USD 10.00", "USD 5.28", "USD 0.30", "USD 0.0012"],
);
const feed = { rates: { USD: 1, LKR: 300, GBP: 0.75 }, time_last_update_unix: 1000000 };
const updated = 1000000000,
  aDay = 86400000;
assert(valid(feed) && !valid({}) && !valid(null) && !valid({ ...feed, rates: { USD: 1 } }));
assert(!due(feed, updated + aDay - 1) && due(feed, updated + aDay));
assert(due({ ...feed, time_next_update_unix: 1000060 }, updated + 60000));
assert.equal(perRupee(feed, "GBP", updated), 0.0025);
assert.equal(perRupee(feed, "XXX", updated), undefined);
assert.equal(perRupee(undefined, "GBP", updated), undefined);
assert.equal(perRupee(feed, "GBP", updated + 8 * aDay), undefined, "too old to show");
console.log("Currency tests passed");
