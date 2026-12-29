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

// The back link only ever leads to the home page list or the map.
assert.equal(listAddress("/map?show=Dining&pin=a"), "/map?show=Dining&pin=a");
assert.equal(listAddress("/map"), "/map");
assert.equal(listAddress("/mapped"), "");
assert.equal(listAddress("/?type=Stays&show=24"), "/?type=Stays&show=24#offers");
assert.equal(listAddress("/"), "/#offers");
for (const bad of [null, "", "//evil.example", "/admin", "https://evil.example", "javascript:x"])
  assert.equal(listAddress(bad), "");

// The map's address keeps what it shows, and ignores anything it can't.
const { mapAddress, readMap } = require("../app/map/address.ts");
const read = (address) => readMap(new URL(address, "http://localhost").searchParams);
assert.equal(mapAddress("Offers", ""), "/map");
for (const [mode, pin, view] of [
  ["Day Outs", "offers:Nuwara Eliya/Nuwara Eliya", { lat: 6.9497, lng: 80.7891, zoom: 13 }],
  ["Places", "ella-nine-arch-bridge", undefined],
  ["Offers", "offers:venue:6.8,81.05", { lat: 6.8, lng: 81, zoom: 9 }],
])
  assert.deepEqual(read(mapAddress(mode, pin, view)), { mode, pin, view });
for (const at of ["", "x", "7,80", "51.5,0.1,9", "7.2,80.6,40", "7.2,80.6,2", "NaN,NaN,9"])
  assert.equal(read("/map?at=" + at).view, undefined, at);
assert.equal(read("/map?show=Nope").mode, "Offers");
console.log("offer page ok");
