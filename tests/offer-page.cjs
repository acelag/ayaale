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
      esModuleInterop: true,
    }),
    f,
  );
const { validity } = require("../app/card.tsx");
const { listAddress } = require("../app/last-list.ts");

// Dates are Sri Lankan. Stays name the last night, everything else the last day.
const end = Date.parse("2026-12-30T23:59+05:30");
assert.equal(validity(end, 0, "Stays"), "Stay by 30 Dec 2026");
assert.equal(validity(end, 0), "Stay by 30 Dec 2026", "older offers without a type are stays");
assert.equal(validity(end, 0, "Dining"), "Valid until 30 Dec 2026");
assert.equal(validity(end, 0, "Day Outs"), "Valid until 30 Dec 2026");
assert.equal(validity(end, end, "Stays"), "Expired");

// The back link only ever leads to the home page list.
assert.equal(listAddress("/?type=Stays&show=24"), "/?type=Stays&show=24#offers");
assert.equal(listAddress("/"), "/#offers");
for (const bad of [null, "", "//evil.example", "/admin", "https://evil.example", "javascript:x"])
  assert.equal(listAddress(bad), "");
console.log("offer page ok");
