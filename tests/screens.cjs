/* eslint-disable @typescript-eslint/no-require-imports -- Standalone test with a stand-in for the settings store. */
const { test } = require("node:test");
const assert = require("node:assert/strict");
const ts = require("typescript"),
  fs = require("node:fs");
Object.assign(process.env, {
  NODE_ENV: "production",
  AYAALE_KEY: "test-key",
  NEXT_PUBLIC_SUPABASE_URL: "https://settings.invalid",
  SUPABASE_SECRET_KEY: "test",
});
require.extensions[".tsx"] = () => {};
require.extensions[".ts"] = (m, f) =>
  m._compile(
    ts.transpile(fs.readFileSync(f, "utf8"), {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    }),
    f,
  );
require.cache[require.resolve("next/headers")] = {
  loaded: true,
  exports: { cookies: async () => ({ get: () => undefined }) },
};
let row = { id: 1, locked: true, digest: "old", revision: "r" };
let column = true;
global.fetch = async (_, { method, body }) => {
  const change = body && JSON.parse(body);
  // As the database answers when it is asked to fill a column it doesn't have.
  if (change && "screen" in change && !column) return Response.json({}, { status: 400 });
  if (method === "PATCH") row = { ...row, ...change };
  return Response.json([row]);
};
const { saveSettings } = require("../app/gate.ts");
const { isScreen, screenFor } = require("../app/screens.ts");

test("anything unknown shows the beach", () => {
  for (const odd of [undefined, null, "", "winter", 4]) assert.equal(screenFor(odd), "beach");
  assert.equal(screenFor("new-year"), "new-year");
  assert(!isScreen("winter"));
});
test("the page is saved with the other settings, and keeps its place without one", async () => {
  await saveSettings(true, "", "new-year");
  assert.equal(row.screen, "new-year");
  assert.equal(row.digest, "old", "an empty PIN keeps the old one");
  await saveSettings(false, "");
  assert.equal(row.screen, "new-year");
  assert.equal(row.locked, false);
  await saveSettings(true, "", "beach");
  assert.equal(row.screen, "beach");
});
test("locking still works before the database has a place for the page", async () => {
  column = false;
  row = { id: 1, locked: false, digest: null, revision: "r" };
  await saveSettings(true, "", "beach");
  assert.equal(row.locked, true);
  await assert.rejects(saveSettings(false, "", "new-year"));
  assert.equal(row.locked, true, "nothing is half saved");
});
