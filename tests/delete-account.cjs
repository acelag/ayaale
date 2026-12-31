/* eslint-disable @typescript-eslint/no-require-imports -- Standalone test with stand-ins for sign-in and storage. */
const { test } = require("node:test");
const assert = require("node:assert/strict");
const ts = require("typescript"),
  fs = require("node:fs"),
  path = require("node:path");
Object.assign(process.env, {
  AYAALE_KEY: "test-key",
  NEXT_PUBLIC_SUPABASE_URL: "https://auth.invalid",
  SUPABASE_SECRET_KEY: "test",
});
// Only looked up by name: the real one needs a browser page.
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
const app = path.resolve(__dirname, "../app") + "/";
const jar = new Map();
const mock = (name, exports) => {
  require.cache[require.resolve(name)] = { exports, loaded: true };
};
/** The app's modules, as they run on the live site or on this computer. */
function load(env) {
  process.env.NODE_ENV = env;
  for (const key of Object.keys(require.cache)) if (key.startsWith(app)) delete require.cache[key];
  mock("../app/card.tsx", { kinds: ["Stays", "Dining", "Day Outs"], price: (h) => h.rate });
  mock("next/headers", {
    cookies: async () => ({ get: (k) => (jar.has(k) ? { value: jar.get(k) } : undefined) }),
  });
  mock("next/server", {
    after: () => {},
    NextResponse: class extends Response {
      cookies = { set: (k, v) => jar.set(k, v), delete: (k) => jar.delete(k) };
    },
  });
  return {
    session: require("../app/account/session.ts"),
    account: require("../app/api/account/store.ts"),
    route: require("../app/account/delete/route.ts"),
    trips: require("../app/api/trips/store.ts"),
  };
}
const [me, friend, other] = [1, 2, 3].map((n) => `0000000${n}-0000-4000-8000-000000000000`);
const team = (members, board) => ({ id: "team", trip: "t", invites: [], members, board });
const empty = { payments: [], gear: [], votes: [], comments: [], events: [], former: [] };
/** A friend's trip that this account joined, spoke in and paid for. */
const joined = () => ({
  user_id: friend,
  revision: "r1",
  plans: [{ id: "t" }],
  collaborators: [me, other],
  teams: [
    {
      ...team(
        [
          { id: me, name: "Kamal", role: "Editor", personal: { notes: "my notes" } },
          { id: other, name: "Ruwan", role: "Viewer" },
        ],
        {
          ...empty,
          payments: [
            { id: "p", title: "Van", cents: 900, payer: me, people: [me, friend], transfer: false },
          ],
          gear: [{ id: "g", title: "Tent", assigned: me, packed: false }],
          votes: [{ activity: "a", user: me, choice: "Yes" }],
          comments: [
            { id: "c", user: me, text: "Mine", at: "", activity: "" },
            { id: "d", user: other, text: "Theirs", at: "", activity: "" },
          ],
          events: [{ id: "e", user: me, at: "", text: "joined the trip" }],
        },
      ),
      seen: { [me]: "e", [other]: "e" },
    },
  ],
});
/** A trip this account was removed from earlier, which still remembers its name. */
const past = () => ({
  user_id: other,
  revision: "r1",
  plans: [{ id: "t" }],
  collaborators: [],
  teams: [team([], { ...empty, former: [{ id: me, name: "Kamal" }] })],
});
const send = (route, confirm, origin = "https://ayaale.com") =>
  route
    .POST(
      new Request("https://ayaale.com/account/delete", {
        method: "POST",
        headers: { origin, host: "ayaale.com" },
        body: new URLSearchParams({ confirm }),
      }),
    )
    .then((r) => r.headers.get("location") ?? r.status);
const signIn = ({ sign, accountCookie }, role = "traveller") => {
  jar.clear();
  jar.set(accountCookie, sign(accountCookie, role, me, 60));
};
const checkFriend = (row) => {
  const [t] = row.teams;
  assert.deepEqual(
    t.members.map((m) => m.name),
    ["Ruwan"],
  );
  assert.deepEqual([t.board.votes, t.board.gear[0].assigned], [[], ""]);
  assert.deepEqual(
    t.board.comments.map((c) => c.text),
    ["Theirs"],
  );
  assert.equal(t.board.payments.length, 1, "the others still need to settle up");
  assert.deepEqual(t.board.former, [{ id: me, name: "Deleted account" }]);
  assert(!JSON.stringify(row).includes("Kamal") && !JSON.stringify(row).includes("my notes"));
};

test("on this computer: trips, shared trips, hotel and offers all go", async () => {
  const cwd = process.cwd();
  const tmp = fs.mkdtempSync(require("node:os").tmpdir() + "/ayaale-delete-");
  process.chdir(tmp);
  try {
    const { session, account, route, trips } = load("test");
    const write = (file, value) => fs.writeFileSync(".stayday/" + file, JSON.stringify(value));
    const read = (file) => JSON.parse(fs.readFileSync(".stayday/" + file, "utf8"));
    fs.mkdirSync(".stayday/trips", { recursive: true });
    write("local-logins.json", [{ id: me, email: "kamal@example.com" }, { id: friend }]);
    write("trips/" + me + ".json", { plans: [{ id: "x" }, { id: "y" }], teams: [], revision: "r" });
    write("trips/" + friend + ".json", joined());
    write("trips/" + other + ".json", past());
    write("offers.json", [{ id: "1", accountId: me }, { id: "2", accountId: friend }, { id: "3" }]);
    write("hotels.json", [
      { id: me, approved: true },
      { id: friend, approved: true },
    ]);
    signIn(session, "hotel");
    assert.deepEqual(await account.summary(me), {
      email: "kamal@example.com",
      trips: 2,
      shared: 0,
      joined: 1,
      hotel: true,
      offers: 1,
    });
    assert.equal(await send(route, "delete", "https://evil.example"), 403);
    assert.equal(await send(route, "yes"), "/account?status=unconfirmed");
    assert.equal(read("offers.json").length, 3, "nothing happens without the word");
    assert.equal(await send(route, " Delete "), "/account?status=deleted");
    assert.equal(jar.size, 0, "signed out");
    assert.equal(await send(route, "delete"), "/account?status=expired");
    assert.deepEqual(
      read("offers.json").map((h) => h.id),
      ["2", "3"],
    );
    assert.deepEqual(
      read("hotels.json").map((h) => h.id),
      [friend],
    );
    assert.deepEqual(read("local-logins.json"), [{ id: friend }]);
    assert(!fs.existsSync(".stayday/trips/" + me + ".json"));
    checkFriend((await trips.rows(friend))[0]);
    assert(!JSON.stringify(await trips.rows(other)).includes("Kamal"), "forgotten there too");
  } finally {
    process.chdir(cwd);
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("a Super Admin can delete an account the same way, but not a tester's or a login", async () => {
  const cwd = process.cwd();
  const tmp = fs.mkdtempSync(require("node:os").tmpdir() + "/ayaale-delete-");
  process.chdir(tmp);
  try {
    load("test");
    let admin = false;
    mock("../app/gate.ts", {
      session: async (role) => role === "super" && admin,
      settings: async () => ({ locked: true }),
    });
    const { GET, POST } = require("../app/api/users/route.ts");
    const write = (file, value) => fs.writeFileSync(".stayday/" + file, JSON.stringify(value));
    const read = (file) => JSON.parse(fs.readFileSync(".stayday/" + file, "utf8"));
    const post = async (body, origin = "https://ayaale.com") => {
      const res = await POST(
        new Request("https://ayaale.com/api/users", {
          method: "POST",
          headers: { origin, host: "ayaale.com", "content-type": "application/json" },
          body: JSON.stringify(body),
        }),
      );
      return [res.status, await res.json()];
    };
    fs.mkdirSync(".stayday/trips", { recursive: true });
    write("local-logins.json", [{ id: me, email: "kamal@example.com" }, { id: friend }]);
    write("trips/" + me + ".json", { plans: [{ id: "x" }], teams: [], revision: "r" });
    write("trips/" + friend + ".json", joined());
    write("offers.json", [
      { id: "1", accountId: me },
      { id: "2", accountId: friend },
    ]);
    write("hotels.json", [
      { id: me, approved: true },
      { id: other, email: "inn-1234@testers.ayaale.com", approved: true },
    ]);
    write("testers.json", [{ id: other, name: "Inn", role: "hotel", username: "inn-1234" }]);
    const gone = { action: "delete", id: me, confirm: "delete" };
    assert.equal((await post(gone))[0], 403);
    admin = true;
    assert.equal((await post(gone, "https://evil.example"))[0], 403);
    assert.equal((await post({ ...gone, confirm: "" }))[0], 400);
    assert.equal((await post({ ...gone, id: "original-hotel" }))[0], 400);
    assert.equal((await post({ ...gone, id: other }))[0], 409);
    assert.equal(read("offers.json").length, 2, "nothing has gone yet");
    const { users } = await (await GET()).json();
    const row = (id) => users.find((u) => u.id === id);
    assert(row(me).deletable && !row(other).deletable && row(other).tester);
    assert(!row("site-super-admin").deletable);
    const [, holds] = await post({ action: "summary", id: me });
    assert.deepEqual([holds.trips, holds.joined, holds.offers], [1, 1, 1]);
    assert.equal((await post(gone))[0], 200);
    assert.deepEqual(read("local-logins.json"), [{ id: friend }]);
    assert.deepEqual(
      read("offers.json").map((h) => h.id),
      ["2"],
    );
    assert(!fs.existsSync(".stayday/trips/" + me + ".json"));
    assert(!JSON.stringify(read("trips/" + friend + ".json")).includes("Kamal"));
  } finally {
    process.chdir(cwd);
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("on the live site: the login goes last, and a busy trip is tried again", async () => {
  const { session, route } = load("production");
  let refuse = "ayaale_hotel_profiles",
    clash = 1;
  const log = [];
  const tables = {
    ayaale_hotel_accounts: [{ id: me, approved: true }],
    ayaale_hotel_profiles: [{ owner: me, profile: {} }],
    ayaale_offer_store: [{ id: "1", payload: { id: "1", accountId: me }, revision: "v" }],
    ayaale_trips: [joined(), past()],
  };
  const users = new Set([me]);
  global.fetch = async (address, { method = "GET", body } = {}) => {
    const url = new URL(address),
      name = url.pathname.split("/").at(-1);
    if (method !== "GET") log.push(method + " " + (tables[name] ? name : "login"));
    if (url.pathname.startsWith("/auth/")) {
      if (method === "DELETE") return users.delete(me) ? Response.json({}) : missing();
      return users.has(me) ? Response.json({ id: me, email: "kamal@example.com" }) : missing();
    }
    if (name === refuse && method === "DELETE") return Response.json({}, { status: 403 });
    let found = tables[name];
    for (const [key, value] of url.searchParams) {
      if (key === "or")
        found = found.filter((r) => r.user_id === me || r.collaborators.includes(me));
      else if (value.startsWith("cs.")) {
        assert.deepEqual(JSON.parse(value.slice(3)), [{ board: { former: [{ id: me }] } }]);
        found = found.filter((r) => r.teams.some((t) => t.board?.former.some((m) => m.id === me)));
      } else if (value.startsWith("eq."))
        found = found.filter((r) => String(r[key]) === value.slice(3));
    }
    if (method === "DELETE") tables[name] = tables[name].filter((r) => !found.includes(r));
    if (method === "PATCH") {
      if (clash-- > 0) return Response.json([]);
      for (const r of found) Object.assign(r, JSON.parse(body));
    }
    return Response.json(structuredClone(found));
  };
  const missing = () => Response.json({}, { status: 404 });
  const quiet = console.error;
  console.error = () => {};
  signIn(session);
  assert.equal(await send(route, "delete"), "/account?status=undeleted");
  console.error = quiet;
  assert(users.has(me) && jar.size, "still able to sign in and try again");
  refuse = "";
  log.length = 0;
  assert.equal(await send(route, "delete"), "/account?status=deleted");
  assert.equal(log.at(-1), "DELETE login");
  assert.equal(log.filter((l) => l === "PATCH ayaale_trips").length, 3, "one clash, then both");
  assert.equal(tables.ayaale_offer_store.length + tables.ayaale_hotel_accounts.length, 0);
  checkFriend(tables.ayaale_trips[0]);
  assert(!JSON.stringify(tables.ayaale_trips[1]).includes("Kamal"));
});
