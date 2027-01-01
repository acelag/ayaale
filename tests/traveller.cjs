/* eslint-disable @typescript-eslint/no-require-imports -- Standalone test with a stand-in for account storage. */
const { test } = require("node:test");
const assert = require("node:assert/strict");
const ts = require("typescript"),
  fs = require("node:fs");
Object.assign(process.env, {
  NODE_ENV: "production",
  AYAALE_KEY: "test-key",
  NEXT_PUBLIC_SUPABASE_URL: "https://auth.invalid",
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
const jar = new Map();
const mock = (name, exports) => {
  require.cache[require.resolve(name)] = { exports, loaded: true };
};
mock("next/headers", {
  cookies: async () => ({ get: (k) => (jar.has(k) ? { value: jar.get(k) } : undefined) }),
});
const id = "00000001-0000-4000-8000-000000000000";
const login = {
  id,
  user_metadata: { full_name: "Nimal Perera" },
  app_metadata: { provider: "google", saved: ["offer-1"] },
};
let broken = false;
global.fetch = async (address, { method = "GET", body } = {}) => {
  assert.equal(new URL(address).pathname, "/auth/v1/admin/users/" + id);
  if (broken) return new Response(null, { status: 500 });
  // As the real service does, new account data is added to what is there.
  if (method === "PUT") Object.assign(login.app_metadata, JSON.parse(body).app_metadata);
  return Response.json(login);
};
const { cleanTraveller, nobody } = require("../app/traveller.ts");
const { travellerDetails } = require("../app/api/account/details.ts");
const { savedOffers } = require("../app/api/saved/store.ts");
const session = require("../app/account/session.ts");
const { POST } = require("../app/account/details/route.ts");

const signIn = (role) =>
  jar.set(session.accountCookie, session.sign(session.accountCookie, role, id, 60));
async function save(fields, origin = "https://ayaale.com") {
  const r = await POST(
    new Request("https://ayaale.com/account/details", {
      method: "POST",
      headers: { origin, host: "ayaale.com" },
      body: new URLSearchParams([["account", id], ...fields]),
    }),
  );
  return r.headers.get("location")?.split("status=")[1] ?? r.status;
}

test("only what makes sense is kept", () => {
  for (const odd of [null, undefined, "x", 4, [], { home: {}, interests: "Food", people: [] }])
    assert.deepEqual(cleanTraveller(odd), nobody);
  const got = cleanTraveller({
    name: "  Nimal \n\u0000  Perera " + "x".repeat(99),
    home: "atlantis",
    people: "2.5",
    party: "Couple",
    mode: "Rocket",
    pace: "4",
    interests: ["Food", "Food", "Gambling", "Temples"],
    admin: true,
  });
  assert.equal(got.name.length, 40);
  assert(got.name.startsWith("Nimal Perera x"));
  assert.deepEqual(got, {
    ...nobody,
    name: got.name,
    party: "Couple",
    interests: ["Temples", "Food"],
  });
  assert.equal(cleanTraveller({ name: "නිමල්" }).name, "නිමල්");
  assert.equal(cleanTraveller({ people: "101" }).people, 0);
});
test("details are saved, and nothing else on the account changes", async () => {
  assert.equal((await travellerDetails(id)).name, "Nimal", "Google's name until they choose one");
  jar.clear();
  assert.equal(await save([]), "expired");
  signIn("hotel");
  assert.equal(await save([["name", "Hotel"]]), "unkept");
  signIn("traveller");
  assert.equal(await save([["name", "X"]], "https://elsewhere.example"), 403);
  const sent = [
    ["name", "Nim"],
    ["phone", "077 123 4567"],
    ["home", "galle"],
    ["people", "4"],
    ["party", "Family"],
    ["mode", "Van"],
    ["pace", "1"],
    ["interests", "Food"],
    ["interests", "Beaches"],
  ];
  assert.equal(await save(sent), "kept");
  const details = {
    name: "Nim",
    phone: "+94771234567",
    home: "galle",
    people: 4,
    party: "Family",
    mode: "Van",
    pace: 1,
    interests: ["Food", "Beaches"],
  };
  assert.deepEqual(await travellerDetails(id), details);
  assert.deepEqual(
    await savedOffers(id),
    {
      ids: ["offer-1"],
      details: { ...details, phone: "" },
    },
    "the number never goes to the trip pages",
  );
  assert.equal(await save([...sent.slice(2), ["phone", "12345"]]), "number");
  const after = await travellerDetails(id);
  assert.equal(after.phone, "+94771234567", "a mistyped number leaves the old one");
  assert.equal(after.people, 4);
  assert.equal(await save([["phone", "+44 (7911) 123-456"]]), "kept");
  assert.equal((await travellerDetails(id)).phone, "+447911123456");
  assert.equal(login.app_metadata.provider, "google");
  assert.equal(await save([["name", ""]]), "kept");
  assert.equal((await travellerDetails(id)).name, "", "an empty name is their choice");
  assert.equal((await travellerDetails(id)).phone, "", "an empty number removes it");
  broken = true;
  const log = console.error;
  console.error = () => {};
  assert.equal(await save(sent), "unkept");
  console.error = log;
  broken = false;
});
test("another account's page can't change this one", async () => {
  const r = await POST(
    new Request("https://ayaale.com/account/details", {
      method: "POST",
      headers: { origin: "https://ayaale.com", host: "ayaale.com" },
      body: new URLSearchParams({ account: "someone-else", name: "Wrong" }),
    }),
  );
  assert.equal(r.headers.get("location"), "/account?status=unkept");
  assert.equal((await travellerDetails(id)).name, "");
});
test("the trips page gets a plain answer, and only a traveller can read their account", async () => {
  const r = await POST(
    new Request("https://ayaale.com/account/details", {
      method: "POST",
      headers: { origin: "https://ayaale.com", host: "ayaale.com", accept: "application/json" },
      body: new URLSearchParams({ account: id, name: "Nimal", phone: "0771234567" }),
    }),
  );
  assert.equal(r.status, 200);
  const { status, details } = await r.json();
  assert.equal(status, "kept");
  assert.equal(details.phone, "+94771234567");
  const { GET } = require("../app/api/account/route.ts");
  signIn("hotel");
  assert.equal((await GET()).status, 401);
  jar.clear();
  assert.equal((await GET()).status, 401);
  signIn("traveller");
  const mine = await GET();
  assert.match(mine.headers.get("cache-control"), /private, no-store/);
  const body = await mine.json();
  assert.equal(body.account, id);
  assert.deepEqual(body.details, details);
  // This test's storage only knows logins, so the rest is missing and says so.
  assert.equal(body.summary, null);
});
