/* eslint-disable @typescript-eslint/no-require-imports -- Run standalone against the TypeScript modules. */
// How the live site records who asked to be checked, before and after its database can.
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
process.env.NODE_ENV = "production";
process.env.SUPABASE_SECRET_KEY = "test";
process.env.NEXT_PUBLIC_SUPABASE_URL = "https://db.invalid";
require.cache[require.resolve("../app/api/testers/store.ts")] = { exports: {}, loaded: true };
const sent = [];
let ready = false,
  changed = [{ id: "a" }];
global.fetch = async (address, { method, body }) => {
  const url = new URL(address);
  const about = url.search + (body ?? "");
  if (!ready && /submitted_at|decline_reason/.test(about))
    return Response.json({ code: "42703" }, { status: 400 });
  if (method === "GET")
    return Response.json([
      { id: "a", submitted_at: "2027-01-02T00:00:00Z", decline_reason: null },
      { id: "b", submitted_at: null, decline_reason: "Add a photo" },
    ]);
  sent.push({ method, url, body: JSON.parse(body) });
  return Response.json(changed);
};
const { hotelReviews, setDeclined, submitHotel } = require("../app/api/hotels/store.ts");
(async () => {
  // Declining still works before the new columns exist.
  assert.equal(await hotelReviews(), null);
  await setDeclined("a", true, "Add a photo");
  assert.deepEqual(sent.pop().body, { id: "a", declined: true });
  await assert.rejects(submitHotel("a"));

  ready = true;
  const reviews = await hotelReviews();
  assert.deepEqual(reviews.get("a"), { submitted: true, reason: "" });
  assert.deepEqual(reviews.get("b"), { submitted: false, reason: "Add a photo" });
  await setDeclined("a", true, "Add a photo");
  assert.deepEqual(sent.pop().body, {
    id: "a",
    declined: true,
    submitted_at: null,
    decline_reason: "Add a photo",
  });
  await setDeclined("a", false);
  const back = sent.pop().body;
  assert(back.submitted_at && back.decline_reason === null && back.declined === false);

  // Only a partner that is waiting and hasn't asked yet is changed.
  assert.equal(await submitHotel("a"), true);
  const { method, url, body } = sent.pop();
  assert.equal(method, "PATCH");
  assert.deepEqual(Object.fromEntries(url.searchParams), {
    id: "eq.a",
    approved: "is.false",
    submitted_at: "is.null",
  });
  assert(body.submitted_at && body.declined === false && body.decline_reason === null);
  changed = [];
  assert.equal(await submitHotel("a"), false);
  console.log("Partner review checks passed");
})();
