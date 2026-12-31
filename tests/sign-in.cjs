/* eslint-disable @typescript-eslint/no-require-imports -- Standalone route test with stand-ins for sign-in, storage and email. */
const { test } = require("node:test");
const assert = require("node:assert/strict");
const ts = require("typescript"),
  fs = require("node:fs");
Object.assign(process.env, {
  NODE_ENV: "production",
  AYAALE_KEY: "test-key",
  NEXT_PUBLIC_SUPABASE_URL: "https://auth.invalid",
  SUPABASE_SECRET_KEY: "test",
  BREVO_API_KEY: "test",
  BREVO_SENDER_EMAIL: "hello@example.invalid",
  AYAALE_ALERT_EMAIL: "owner@example.invalid",
});
require.extensions[".ts"] = (m, f) =>
  m._compile(
    ts.transpile(fs.readFileSync(f, "utf8"), {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    }),
    f,
  );
const jar = new Map();
const mock = (name, exports) => {
  require.cache[require.resolve(name)] = { exports, loaded: true };
};
mock("next/headers", {
  cookies: async () => ({ get: (k) => (jar.has(k) ? { value: jar.get(k) } : undefined) }),
});
const later = [];
mock("next/server", {
  after: (work) => later.push(work()),
  NextResponse: class extends Response {
    cookies = { set: (k, v) => jar.set(k, v), delete: (k) => jar.delete(k) };
  },
});
const id = "11111111-1111-4111-8111-111111111111",
  email = "new.hotel@example.invalid";
const user = { id, email, email_confirmed_at: "2026-12-31T00:00:00Z" };
let known = false,
  brevoWorks = true;
const mail = [],
  checks = [];
global.fetch = async (url, { body } = {}) => {
  const data = body && JSON.parse(body);
  if (url.includes("/otp")) return Response.json({});
  if (url.includes("/verify")) {
    checks.push(data);
    return data.token === "123456"
      ? Response.json({ user })
      : Response.json({ msg: "expired" }, { status: 403 });
  }
  if (url.includes("/token")) return Response.json({ user });
  if (url.includes("ayaale_hotel_accounts")) {
    const rows = known ? [] : [data];
    known = true;
    return Response.json(rows);
  }
  if (url.startsWith("https://api.brevo.com/")) {
    mail.push(data);
    return new Response("{}", { status: brevoWorks ? 201 : 500 });
  }
  throw Error("Unexpected request " + url);
};
const { GET, POST } = require("../app/account/auth/route.ts");
const post = async (fields) =>
  (
    await POST(
      new Request("https://ayaale.com/account/auth", {
        method: "POST",
        headers: { origin: "https://ayaale.com", host: "ayaale.com" },
        body: new URLSearchParams({ role: "hotel", ...fields }),
      }),
    )
  ).headers.get("location");
const open = async () =>
  (await GET(new Request("https://ayaale.com/account/auth?code=abc"))).headers.get("location");

test("sign-in works with a code or a link, and new hotels are announced once", async () => {
  assert.equal(await open(), "/account?status=elsewhere", "a link opened in another browser");
  assert.equal(
    await post({ provider: "code", code: "123456" }),
    "/account?role=hotel&status=expired",
  );
  assert.equal(await post({ provider: "email", email }), "/account?role=hotel&status=sent");
  assert.equal(await post({ provider: "code", code: "12" }), "/account?role=hotel&status=wrong");
  assert.equal(checks.length, 0, "an incomplete code is not sent on");
  assert.equal(
    await post({ provider: "code", code: "999999" }),
    "/account?role=hotel&status=wrong",
  );
  // The role comes from the sign-in that started, not from the form.
  assert.equal(await post({ provider: "code", code: "123 456", role: "traveller" }), "/admin");
  assert.deepEqual(checks.at(-1), { type: "email", email, token: "123456" });
  assert(jar.has("ayaale-member") && !jar.has("ayaale-verification"));
  await Promise.all(later);
  assert.equal(mail.length, 1);
  assert.equal(mail[0].to[0].email, "owner@example.invalid");
  assert(mail[0].htmlContent.includes(email));

  await post({ provider: "email", email });
  assert.equal(await open(), "/admin", "the link still works in the same browser");
  await Promise.all(later);
  assert.equal(mail.length, 1, "a known hotel is not announced again");

  await post({ provider: "email", email });
  const before = checks.length;
  let last;
  for (let i = 0; i < 12; i++) last = await post({ provider: "code", code: "000000" });
  assert.equal(last, "/account?role=hotel&status=tries");
  assert(checks.length - before < 9, "guessing is cut off");
});

test("the approval email is safe and never gets in the way", async () => {
  const { emailApproved } = require("../app/api/hotels/email.ts");
  assert.equal(await emailApproved(email, "<b>Inn</b>", 2), true);
  const sent = mail.at(-1);
  assert.equal(sent.to[0].email, email);
  assert.equal(sent.replyTo.email, "owner@example.invalid");
  assert(!sent.htmlContent.includes("<b>Inn") && sent.htmlContent.includes("your 2 offers"));
  brevoWorks = false;
  assert.equal(await emailApproved(email, "Inn", 0), false);
  delete process.env.BREVO_API_KEY;
  const count = mail.length;
  assert.equal(await emailApproved(email, "Inn", 0), false);
  assert.equal(mail.length, count);
});
