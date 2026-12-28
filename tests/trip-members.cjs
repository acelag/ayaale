/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS test harness loads TypeScript with mocked dependencies. */
// Run with node tests/trip-members.cjs. No API key or network required.
const assert = require("node:assert/strict");
const ts = require("typescript"),
  fs = require("node:fs");
require.extensions[".ts"] = (m, file) =>
  m._compile(
    ts.transpile(fs.readFileSync(file, "utf8"), {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    }),
    file,
  );
const { mkdtempSync, rmSync } = fs;
const tmp = mkdtempSync(require("os").tmpdir() + "/ayaale-members-");
const cwd = process.cwd();
const owner = crypto.randomUUID(),
  editor = crypto.randomUUID(),
  viewer = crypto.randomUUID();
let actor = owner;
const mock = (path, exports) => {
  const id = require.resolve(path);
  require.cache[id] = { exports, loaded: true };
};
mock("../app/account/session.ts", { member: async () => ({ value: actor }) });
mock("../app/gate.ts", { settings: async () => ({}), allowed: async () => true });
const api = require("../app/api/trips/route.ts");
const { samples, makeSample } = require("../app/trips/samples.ts");
const request = async (user, method = "GET", data = {}, status = 200) => {
  actor = user;
  const r = await api[method](
    new Request("http://localhost/api/trips", {
      method,
      headers: {
        "content-type": "application/json",
        origin: "http://localhost",
        host: "localhost",
      },
      body: method === "GET" ? undefined : JSON.stringify({ account: user, owner, ...data }),
    }),
  );
  assert.equal(r.status, status, JSON.stringify([method, data.action, status, r.status]));
  return r.json();
};
async function run() {
  process.env.NODE_ENV = "test";
  process.chdir(tmp);
  const plan = makeSample(samples[0]);
  plan.notes = "private notes";
  plan.home.place = "private home";
  plan.bags = [{ name: "private suitcase", contents: [] }];
  const plans = [plan, makeSample(samples[1])];
  let { revision } = await request(owner, "PUT", { plans, revision: null });
  const invite = async (role) => {
    const r = await request(owner, "POST", { revision, action: "invite", role, trip: plan.id });
    revision = r.revision;
    const [, team, token] = r.link.split(".");
    return { team, token, action: "accept", name: role };
  };
  const link = await invite("Viewer");
  const revoked = (await request(owner)).access[0].invites[0];
  revision = (
    await request(owner, "POST", {
      action: "revoke",
      revision,
      team: link.team,
      target: revoked.id,
    })
  ).revision;
  await request(viewer, "POST", link, 403);
  const expired = await invite("Editor");
  const clock = Date.now;
  try {
    Date.now = () => clock() + 8 * 86400000;
    await request(viewer, "POST", expired, 403);
  } finally {
    Date.now = clock;
  }
  const v = await invite("Viewer");
  const preview = await request(viewer, "POST", { ...v, action: "preview" });
  assert.deepEqual(preview, { name: plan.name, role: "Viewer" });
  revision = (await request(viewer, "POST", v)).revision;
  await request(editor, "POST", v, 403);
  const e = await invite("Editor");
  revision = (await request(editor, "POST", e)).revision;
  const view = await request(viewer);
  assert.equal(view.shared.length, 1);
  assert.equal(view.plans.length, 0);
  assert(!JSON.stringify(view).includes("private"));
  const team = v.team;
  async function group(user, operation, status = 200) {
    const response = await request(
      user,
      "POST",
      { action: "group", team, revision, operation },
      status,
    );
    if (response) revision = response.revision;
  }
  const board = async (user) => (await request(user)).access[0].board;
  const expense = {
    action: "expense",
    payer: owner,
    title: "Lunch",
    amount: "100.01",
    people: [owner, editor, viewer].join(","),
  };
  await group(viewer, expense, 403);
  await group(editor, { ...expense, people: owner + "," + owner }, 400);
  await group(editor, { ...expense, people: crypto.randomUUID() }, 400);
  await group(editor, expense);
  const { ledger } = require("../app/trips/group-model.ts");
  const balance = ledger((await board(viewer)).payments);
  assert.equal(balance.balances.get(owner), 6667);
  assert.equal(balance.balances.get(editor), -3334);
  assert.equal(balance.balances.get(viewer), -3333);
  await group(editor, { action: "settle", payer: editor, people: owner, amount: "100" }, 400);
  for (const x of balance.transfers)
    await group(owner, {
      action: "settle",
      payer: x.from,
      people: x.to,
      amount: (x.cents / 100).toFixed(2),
    });
  assert.equal(ledger((await board(editor)).payments).transfers.length, 0);
  const target = plan.items.find((i) => i.type === "Activity").id;
  const confirmActivity = { action: "confirm-activity", target };
  const reopen = { action: "reopen-activity", target };
  await group(owner, confirmActivity, 400);
  await group(viewer, { action: "vote", target, choice: "Yes" });
  await group(viewer, confirmActivity, 403);
  await group(editor, confirmActivity, 403);
  await group(owner, confirmActivity);
  const confirmed = (await request(editor)).shared[0];
  const chosen = confirmed.items.find((i) => i.id === target);
  assert.equal(chosen.locked, true);
  assert.equal(chosen.booked, plan.items.find((i) => i.id === target).booked);
  assert.equal((await board(viewer)).decisions[0].activity, target);
  await group(viewer, { action: "vote", target, choice: "No" }, 403);
  await group(editor, reopen, 403);
  chosen.locked = false;
  await request(editor, "POST", { action: "edit", team, revision, plan: confirmed }, 403);
  await group(owner, reopen);
  assert.equal((await board(editor)).votes[0].choice, "Yes");
  assert.equal((await board(viewer)).decisions.length, 0);
  assert.equal(
    (await request(viewer)).shared[0].items.find((i) => i.id === target).locked,
    !!plan.items.find((i) => i.id === target).locked,
  );
  console.log("Passed owner approval, vote freezing, itinerary protection and reopening.");
  await group(viewer, { action: "vote", target, choice: "No" });
  assert.equal((await board(owner)).votes.length, 1);
  await group(viewer, { action: "comment", target, title: "Meet at 8?" });
  const comment = (await board(editor)).comments[0];
  assert.equal(comment.user, viewer);
  await group(editor, { action: "uncomment", target: comment.id }, 403);
  await group(owner, { action: "gear", assigned: editor, title: "Picnic mat" });
  const gear = (await board(viewer)).gear[0];
  await group(viewer, { action: "packed", target: gear.id }, 403);
  await group(editor, { action: "assign", target: gear.id, assigned: viewer });
  await group(viewer, { action: "packed", target: gear.id });
  assert.equal((await board(owner)).gear[0].packed, true);
  await group(owner, { action: "read" });
  assert.equal((await request(owner)).access[0].seen, (await board(owner)).events[0].id);
  assert.equal((await request(viewer)).access[0].seen, undefined);
  console.log(
    "Group expenses, settlement, votes, comments, assignment and notification checks passed",
  );
  const changed = {
    ...view.shared[0],
    name: "Changed",
    bags: [{ name: "Viewer bag", contents: [] }],
  };
  await request(viewer, "POST", { action: "edit", team, revision, plan: changed }, 403);
  const stale = revision;
  revision = (await request(viewer, "POST", { action: "personal", team, revision, plan: changed }))
    .revision;
  assert.equal((await request(viewer)).shared[0].bags[0].name, "Viewer bag");
  assert.equal((await request(editor)).shared[0].bags, undefined);
  assert.equal((await request(owner)).plans[0].name, plan.name);
  await request(
    editor,
    "POST",
    { action: "role", team, revision, target: viewer, role: "Editor" },
    403,
  );
  await request(editor, "POST", { action: "edit", team, revision: stale, plan: changed }, 409);
  changed.items[0].title = "New pickup";
  revision = (await request(editor, "POST", { action: "edit", team, revision, plan: changed }))
    .revision;
  assert.equal((await request(viewer)).shared[0].items[0].title, "New pickup");
  const own = await request(owner);
  assert.equal(own.plans[0].name, "Changed");
  assert.equal(own.plans[0].home.place, "private home");
  assert.equal(own.plans[0].notes, plan.notes);
  assert.equal(own.plans[0].bags[0].name, "private suitcase");
  assert(!JSON.stringify(own).includes("Viewer bag"));
  await request(owner, "PUT", { revision: stale, plans }, 409);
  revision = (
    await request(owner, "POST", { action: "role", team, revision, target: editor, role: "Viewer" })
  ).revision;
  await request(editor, "POST", { action: "edit", team, revision, plan: changed }, 403);
  revision = (await request(owner, "POST", { action: "remove", team, revision, target: viewer }))
    .revision;
  assert.equal((await request(viewer)).shared.length, 0);
  await group(viewer, expense, 403);
  assert.equal((await board(owner)).votes.length, 0);
  assert.equal((await board(owner)).gear[0].assigned, "");
  assert.equal((await board(owner)).payments.length, 3);
  await request(viewer, "POST", { action: "personal", team, revision, plan: changed }, 403);
  await request(owner, "PUT", { revision, plans: [] });
  assert.equal((await request(editor)).shared.length, 0);
  console.log("Member lifecycle and privacy checks passed");
}
run().finally(() => {
  process.chdir(cwd);
  rmSync(tmp, { recursive: true, force: true });
});
