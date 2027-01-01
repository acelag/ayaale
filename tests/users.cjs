/* eslint-disable @typescript-eslint/no-require-imports -- Isolated server route with synthetic accounts. */
const { test } = require("node:test");
const assert = require("node:assert/strict");
const ts = require("typescript"),
  fs = require("node:fs");
process.env.NODE_ENV = "production";
process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.invalid";
process.env.SUPABASE_SECRET_KEY = "test";
delete process.env.AYAALE_OWNER;
require.extensions[".ts"] = (m, f) =>
  m._compile(
    ts.transpile(fs.readFileSync(f, "utf8"), {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    }),
    f,
  );
let admin = false;
require.cache[require.resolve("../app/gate.ts")] = {
  loaded: true,
  exports: { session: async (role) => role === "super" && admin },
};
const { GET } = require("../app/api/users/route.ts");
test("account directory protects data and includes later pages, hotels without offers and shared roles", async () => {
  let calls = 0;
  const turnedDown = [];
  global.fetch = async (url) => {
    calls++;
    const { pathname, searchParams } = new URL(url);
    if (pathname === "/auth/v1/admin/users") {
      const start = (Number(searchParams.get("page")) - 1) * 200;
      return Response.json(
        {
          users: Array.from({ length: start === 0 ? 200 : 1 }, (_, i) => ({
            id: String(i + start),
            email: "test" + (i + start) + "@example.invalid",
            user_metadata: { full_name: "Person " + (i + start), private: "not-for-display" },
            app_metadata:
              i + start === 200 ? { traveller: { name: "Nim", phone: "0771234567" } } : {},
          })),
        },
        { headers: { "x-total-count": "201" } },
      );
    }
    if (pathname.endsWith("/ayaale_hotel_accounts") && searchParams.has("declined"))
      return Response.json(turnedDown);
    if (pathname.endsWith("/ayaale_hotel_accounts"))
      return Response.json([
        { id: "0", approved: false },
        { id: "1", approved: true },
      ]);
    if (pathname.endsWith("/ayaale_hotel_profiles"))
      return Response.json([
        { owner: "1", name: "Lake Inn", city: "Kandy" },
        { owner: "profile-only", name: "Hill Inn" },
      ]);
    if (pathname.endsWith("/ayaale_trips"))
      return Response.json([{ user_id: "1", collaborators: ["2"] }]);
    if (pathname.endsWith("/ayaale_offer_store"))
      return Response.json([{ accountId: "1" }, { accountId: "1", sample: true }]);
    throw Error("Unexpected request");
  };
  assert.equal((await GET()).status, 403);
  assert.equal(calls, 0);
  admin = true;
  const response = await GET();
  assert.equal(response.status, 200);
  assert.match(response.headers.get("cache-control"), /no-store/);
  const { users } = await response.json();
  assert(!JSON.stringify(users).includes("not-for-display"));
  assert.equal(users.filter((u) => u.id === "1").length, 1);
  const both = users.find((u) => u.id === "1");
  assert(both.hotel && both.traveller && both.approved);
  assert.equal(both.name, "Lake Inn");
  assert.equal(both.offers, 1);
  assert.equal(users.find((u) => u.id === "0").offers, 0);
  assert.equal(users.find((u) => u.id === "0").approved, false);
  assert(users.find((u) => u.id === "200").traveller);
  assert.equal(users.find((u) => u.id === "200").name, "Nim");
  assert.equal(users.find((u) => u.id === "200").phone, "+94771234567");
  assert.equal(both.phone, "");
  assert(users.find((u) => u.id === "profile-only").hotel);
  assert.equal(users.find((u) => u.id === "0").declined, false);
  // An approved hotel is never shown as declined, whatever an old record says.
  turnedDown.push({ id: "0" }, { id: "1" });
  const after = (await GET().then((r) => r.json())).users;
  assert.equal(after.find((u) => u.id === "0").declined, true);
  assert.equal(after.find((u) => u.id === "1").declined, false);
  const working = global.fetch;
  const failing = (part) => {
    global.fetch = async (url) =>
      url.includes(part) ? new Response(null, { status: 404 }) : working(url);
    return GET().then((r) => r.json());
  };
  // One missing part leaves the rest in place, and says what is missing.
  const partial = await failing("ayaale_trips");
  assert.deepEqual(partial.missing, ["trips"]);
  assert.equal(partial.users.length, users.length);
  const guess = await failing("ayaale_hotel_accounts");
  assert.deepEqual(guess.missing, ["partner approvals"]);
  assert.equal(guess.users.find((u) => u.id === "0").traveller, false, "never guesses a role");
  assert(guess.users.find((u) => u.id === "1").hotel);
  assert.deepEqual((await failing("/auth/")).missing, ["sign-ins"]);
  global.fetch = async () => new Response(null, { status: 503 });
  assert.equal((await GET()).status, 503);
});
