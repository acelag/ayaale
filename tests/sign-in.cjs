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
  TRANSACTIONAL_EMAIL_ENABLED: "true",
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
const durations = new Map();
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
    cookies = {
      set: (k, v, opts) => {
        jar.set(k, v);
        durations.set(k, opts?.maxAge);
      },
      delete: (k) => jar.delete(k),
    };
  },
});
const id = "11111111-1111-4111-8111-111111111111",
  email = "new.hotel@example.invalid";
const user = { id, email, email_confirmed_at: "2026-12-31T00:00:00Z" };
let known = false,
  brevoWorks = true;
// Whether the database can record who asked to be checked.
let reviewed = false;
const mail = [],
  checks = [];
const swaps = [],
  handed = [];
let googleSays = [{ id_token: "who", access_token: "pass" }];
const sessions = new Map(),
  otpRequests = [],
  updates = [];
const password = "a long test passphrase";
global.fetch = async (url, { body, method, headers } = {}) => {
  const data = typeof body === "string" ? JSON.parse(body) : undefined;
  if (url.includes("/ayaale_member_sessions?")) {
    if (method === "POST") {
      sessions.set(data.digest, data);
      return Response.json([data]);
    }
    const search = new URL(url).searchParams;
    const rows = Array.from(sessions.values()).filter(
      (r) =>
        (!search.has("digest") || search.get("digest") === "eq." + r.digest) &&
        (!search.has("member_id") || search.get("member_id") === "eq." + r.member_id) &&
        (search.get("expires_at") === "lt.now"
          ? Date.parse(r.expires_at) < Date.now()
          : Date.parse(r.expires_at) > Date.now()),
    );
    if (method === "DELETE") for (const row of rows) sessions.delete(row.digest);
    return Response.json(rows);
  }
  if (url.endsWith("/user") && method === "PUT") {
    assert.equal(headers.Authorization, "Bearer verified-token");
    updates.push(data);
    return Response.json(user);
  }
  if (url.includes("/token?grant_type=password"))
    return data.password === password
      ? Response.json({ user })
      : Response.json({}, { status: 400 });
  if (url.includes("/otp")) {
    otpRequests.push(data);
    return Response.json({});
  }
  if (url.includes("/verify")) {
    checks.push(data);
    return data.token === "123456"
      ? Response.json({ user: { ...user, email: data.email }, access_token: "verified-token" })
      : Response.json({ msg: "expired" }, { status: 403 });
  }
  if (url === "https://oauth2.googleapis.com/token") {
    swaps.push(Object.fromEntries(body));
    return Response.json(...googleSays);
  }
  if (url.includes("/token?grant_type=id_token")) {
    handed.push(data);
    return Response.json({ user });
  }
  if (url.includes("/settings")) return Response.json({ external: { google: true } });
  if (url.includes("/token")) return Response.json({ user, access_token: "verified-token" });
  if (url.includes("select=id,submitted_at"))
    return Response.json([], { status: reviewed ? 200 : 400 });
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
        headers: {
          origin: "https://ayaale.com",
          host: "ayaale.com",
          "x-forwarded-for":
            fields.provider === "register" || fields.provider === "recover"
              ? "test-setup"
              : "test-browser",
        },
        body: new URLSearchParams({ role: "hotel", ...fields }),
      }),
    )
  ).headers.get("location");
const open = async (answer = "code=abc") =>
  (await GET(new Request("https://ayaale.com/account/auth?" + answer))).headers.get("location");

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

test("a new partner is announced when it asks to be checked, once that can be recorded", async () => {
  const start = mail.length;
  reviewed = true;
  known = false;
  await post({ provider: "email", email });
  assert.equal(await open(), "/admin");
  await Promise.all(later);
  assert.equal(mail.length, start, "not at sign-up");
  reviewed = false;
  const { emailDeclined, emailSubmitted } = require("../app/api/hotels/email.ts");
  assert.equal(await emailSubmitted(email, "<b>Inn</b>", 1), true);
  assert.equal(mail.at(-1).to[0].email, "owner@example.invalid");
  assert(mail.at(-1).htmlContent.includes("&lt;b&gt;Inn&lt;/b&gt;"));
  assert(mail.at(-1).textContent.includes("with 1 offer."));
  assert.equal(await emailDeclined(email, "Inn", "Add your <address>"), true);
  assert.equal(mail.at(-1).to[0].email, email);
  assert(mail.at(-1).htmlContent.includes("What we need: Add your &lt;address&gt;"));
});

test("Google sign-in goes straight through ayaale.com once it is set up", async () => {
  const { createHash } = require("node:crypto");
  const hex = (text) => createHash("sha256").update(text).digest("hex");
  // Until then it goes through Supabase, as before.
  assert.match(
    await post({ provider: "google", role: "traveller" }),
    /^https:\/\/auth\.invalid\/auth\/v1\/authorize\?/,
  );
  process.env.GOOGLE_CLIENT_ID = "client.example";
  process.env.GOOGLE_CLIENT_SECRET = "hush";
  const start = async () => new URL(await post({ provider: "google", role: "traveller" }));
  let asked = await start();
  assert.equal(asked.origin + asked.pathname, "https://accounts.google.com/o/oauth2/v2/auth");
  assert.equal(asked.searchParams.get("redirect_uri"), "https://ayaale.com/account/auth");
  assert(!asked.href.includes("hush"), "the secret stays on the server");
  const answer = (extra = "code=xyz") =>
    open("state=" + encodeURIComponent(asked.searchParams.get("state")) + "&" + extra);
  assert.equal(await answer(), "/trips");
  const { code, code_verifier, client_secret, redirect_uri } = swaps.at(-1);
  assert.equal(code + client_secret + redirect_uri, "xyzhushhttps://ayaale.com/account/auth");
  const challenge = createHash("sha256").update(code_verifier).digest("base64url");
  assert.equal(challenge, asked.searchParams.get("code_challenge"));
  assert.equal(handed.at(-1).id_token, "who");
  assert.equal(hex(handed.at(-1).nonce), asked.searchParams.get("nonce"));
  assert(jar.has("ayaale-member") && !jar.has("ayaale-verification"));

  // An answer that this browser didn't ask for goes no further.
  const count = swaps.length;
  assert.equal(await answer(), "/account?status=elsewhere", "used twice");
  const old = asked;
  asked = await start();
  assert.notEqual(old.searchParams.get("state"), asked.searchParams.get("state"));
  assert.equal(await open("state=guess&code=xyz"), "/account?role=traveller&status=expired");
  assert.equal(await answer("error=access_denied"), "/account?role=traveller", "pressed Cancel");
  assert.equal(await answer("error=other"), "/account?role=traveller&status=expired");
  assert.equal(swaps.length, count);

  const complain = console.error;
  console.error = () => {};
  googleSays = [{ error: "invalid_grant" }, { status: 400 }];
  assert.equal(await answer(), "/account?role=traveller&status=expired");
  googleSays = [{ error: "invalid_client" }, { status: 401 }];
  assert.equal(await answer(), "/account?role=traveller&status=offline");
  console.error = complain;
  // An emailed link still works alongside it.
  await post({ provider: "email", email });
  assert.equal(await open(), "/admin");
  delete process.env.GOOGLE_CLIENT_ID;
});

test("hotel test mode limits both notifications to the Ayaale mailbox", async () => {
  const { emailOwner, emailApproved, emailsOn } = require("../app/api/hotels/email.ts");
  const hotel = "hello+hoteltest0102@ayaale.com";
  const start = mail.length;
  process.env.TRANSACTIONAL_EMAIL_ENABLED = "test";
  try {
    for (const address of [
      email,
      hotel + ".example.org",
      "hello@ayaale.com",
      "another+hoteltest0102@ayaale.com",
    ]) {
      assert.equal(emailsOn(address), false);
      assert.equal(await emailOwner(address), false);
      assert.equal(await emailApproved(address, "Inn", 0), false);
    }
    assert.equal(mail.length, start);
    assert.equal(await emailOwner(hotel), true);
    assert.equal(await emailApproved(hotel, "Inn", 0), true);
    assert.deepEqual(
      mail.slice(start).map((m) => m.to),
      [[{ email: "hello@ayaale.com" }], [{ email: hotel }]],
    );
    for (const m of mail.slice(start)) {
      assert.equal(m.replyTo.email, "hello@ayaale.com");
      assert(m.subject.startsWith("[Test] "));
    }
  } finally {
    process.env.TRANSACTIONAL_EMAIL_ENABLED = "true";
  }
});

test("the approval email is safe and never gets in the way", async () => {
  const { emailApproved } = require("../app/api/hotels/email.ts");
  assert.equal(await emailApproved(email, "<b>Inn</b>", 2), true);
  const sent = mail.at(-1);
  assert.equal(sent.to[0].email, email);
  assert.equal(sent.replyTo.email, "owner@example.invalid");
  assert(!sent.htmlContent.includes("<b>Inn") && sent.htmlContent.includes("your 2 offers"));
  process.env.TRANSACTIONAL_EMAIL_ENABLED = "false";
  assert.equal(await emailApproved(email, "Inn", 0), false);
  assert.equal(mail.at(-1), sent);
  process.env.TRANSACTIONAL_EMAIL_ENABLED = "true";
  brevoWorks = false;
  assert.equal(await emailApproved(email, "Inn", 0), false);
  delete process.env.BREVO_API_KEY;
  const count = mail.length;
  assert.equal(await emailApproved(email, "Inn", 0), false);
  assert.equal(mail.length, count);
});

test("verified password login, role-specific sessions and revocation", async () => {
  const { member, endDevice } = require("../app/account/session.ts");
  jar.clear();
  assert.equal(await post({ provider: "google" }), "/account?role=hotel&status=partner");
  assert.match(
    await post({ provider: "password", email, password: "incorrect" }),
    /status=credentials$/,
  );
  assert.equal(await member(), null);
  for (const [role, remember, seconds] of [
    ["traveller", "", 86400],
    ["hotel", "", 28800],
    ["traveller", "yes", 2592000],
    ["hotel", "yes", 604800],
  ]) {
    assert.equal(
      await post({ role, provider: "password", email, password, remember }),
      role === "hotel" ? "/admin" : "/trips",
    );
    assert.deepEqual(await member(), { value: id, role });
    assert.equal(durations.get("ayaale-member"), seconds);
  }
  await endDevice();
  assert.equal(await member(), null);
});
test("recovery and registration require an email proof and revoke old sessions", async () => {
  const { member } = require("../app/account/session.ts");
  const set = { provider: "set", password, confirm: password };
  jar.clear();
  assert.match(await post(set), /status=expired$/);
  for (const intent of ["register", "recover"]) {
    assert.equal(await post({ provider: "password", email, password }), "/admin");
    const old = jar.get("ayaale-member");
    jar.clear();
    assert.match(await post({ provider: intent, email, remember: "yes" }), /status=sent$/);
    assert.equal(otpRequests.at(-1).create_user, intent === "register");
    assert.match(await post(set), /status=expired$/);
    assert.match(await open(), /status=choose$/);
    assert.equal(await member(), null);
    const proof = new Map(jar);
    assert.match(await post({ ...set, role: "traveller" }), /status=expired$/);
    assert.match(await post({ ...set, password: "short" }), /status=weak$/);
    assert.match(await post({ ...set, confirm: "different" }), /status=mismatch$/);
    jar.set("ayaale-password-proof", "wrong");
    assert.match(await post(set), /status=expired$/);
    jar.set("ayaale-password-proof", proof.get("ayaale-password-proof"));
    assert.equal(await post(set), "/admin");
    assert.deepEqual(updates.at(-1), { password });
    assert.equal(durations.get("ayaale-member"), 604800);
    assert.deepEqual(await member(), { role: "hotel", value: id });
    for (const [k, v] of proof) jar.set(k, v);
    assert.match(await post(set), /status=expired$/);
    jar.set("ayaale-member", old);
    assert.equal(await member(), null);
  }
  assert.equal(updates.length, 2);
});

test("a traveller can choose a password after a numeric code and remembers the original role", async () => {
  jar.clear();
  const role = "traveller";
  const address = "traveller@example.invalid";
  assert.match(
    await post({ role, provider: "register", email: address, remember: "yes" }),
    /status=sent$/,
  );
  assert.match(await post({ provider: "code", code: "123456" }), /role=traveller&status=choose$/);
  assert.equal(await post({ role, provider: "set", password, confirm: password }), "/trips");
  assert.equal(durations.get("ayaale-member"), 2592000);
  const { recentlySignedIn, member } = require("../app/account/session.ts");
  const now = Date.now;
  try {
    assert.equal(await recentlySignedIn(), true);
    Date.now = () => now() + 601000;
    assert.equal(await recentlySignedIn(), false);
    assert.equal((await member()).role, "traveller");
    Date.now = () => now() + 31 * 86400000;
    assert.equal(await member(), null);
  } finally {
    Date.now = now;
  }
});
