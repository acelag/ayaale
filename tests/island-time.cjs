/* eslint-disable @typescript-eslint/no-require-imports -- Run standalone against the TypeScript module. */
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
const { islandTime } = require("../app/island-time.ts");
// Given in Sri Lanka's time, whatever the clock of the computer or the visitor says.
const at = (time) => islandTime(new Date("2027-01-01T" + time + ":00+05:30"));
for (const [time, sky, greeting] of [
  ["00:00", "night", "Still up? So are the waves"],
  ["04:59", "night", "Still up? So are the waves"],
  ["05:00", "morning", "Good morning from Sri Lanka"],
  ["10:00", "day", "Good morning from Sri Lanka"],
  ["12:00", "day", "Good afternoon from Sri Lanka"],
  ["17:00", "sunset", "Good evening from Sri Lanka"],
  ["18:59", "sunset", "Good evening from Sri Lanka"],
  ["19:00", "night", "Good evening from Sri Lanka"],
  ["23:59", "night", "Good evening from Sri Lanka"],
])
  assert.deepEqual(at(time), { sky, greeting }, time);
console.log("Island time checks passed");
