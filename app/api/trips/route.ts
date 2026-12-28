import { groupAction, notify } from "./group";
import { member } from "../../account/session";
import { allowed, settings } from "../../gate";
import { valid, type Trip } from "../../trips/model";
import type { Snapshot, Team } from "../../trips/members-model";
import { rows, commit, uuid, type Row } from "./store";
import { createHash, randomBytes } from "node:crypto";
const reply = (value: unknown, status = 200) =>
  Response.json(value, { status, headers: { "Cache-Control": "private, no-store" } });
const fail = (status: number) => reply(null, status);
const hash = (token: string) => createHash("sha256").update(token).digest("hex");
const active = (t: Team) => t.invites.filter((i) => i.expires > Date.now());
function snapshot(data: Row[], id: string) {
  const own = data.find((r) => r.user_id === id);
  const out: Snapshot = {
    plans: own?.plans ?? [],
    revision: own?.revision ?? null,
    access: [],
    shared: [],
  };
  for (const row of data)
    for (const t of row.teams) {
      const trip = row.plans.find((p) => p.id === t.trip);
      if (!trip) continue;
      const base = {
        seen: t.seen?.[id],
        board: t.board,
        roster: [
          { id: row.user_id, name: "Owner" },
          ...t.members.map(({ id, name }) => ({ id, name })),
        ],
        owner: row.user_id,
        id: t.id,
        revision: row.revision!,
      };
      if (row.user_id === id) {
        out.access.push({
          ...base,
          role: "Owner",
          trip: t.trip,
          members: t.members.map(({ id, name, role }) => ({ id, name, role })),
          invites: active(t).map(({ id, role, expires }) => ({ id, role, expires })),
        });
      } else {
        const m = t.members.find((x) => x.id === id);
        if (!m) continue;
        const key = "shared:" + t.id;
        out.access.push({ ...base, trip: key, role: m.role });
        out.shared.push({
          ...trip,
          id: key,
          home: m.personal?.home,
          bags: m.personal?.bags,
          notes: m.personal?.notes ?? "",
          revisions: undefined,
          guide: trip.guide ? { ...trip.guide, request: "" } : undefined,
        });
      }
    }
  return out;
}
function keepsDecisions(team: Team, original: Trip, next: Trip) {
  return (team.board?.decisions ?? []).every(({ activity }) => {
    const before = original.items.find((i) => i.id === activity);
    const after = next.items.find((i) => i.id === activity);
    return before && after?.locked && after.type === "Activity" && after.title === before.title;
  });
}
async function handle(req: Request) {
  const user = await member();
  if (!user || !(await allowed(await settings()))) return fail(401);
  const id = user.value;
  if (req.method === "GET") return reply(snapshot(await rows(id, true), id));
  const origin = req.headers.get("origin");
  if (
    !origin ||
    !URL.canParse(origin) ||
    new URL(origin).host !== req.headers.get("host") ||
    req.headers.get("content-type") !== "application/json"
  )
    return fail(403);
  const raw = await req.text();
  if (Buffer.byteLength(raw) > 2000000) return fail(413);
  const body = JSON.parse(raw);
  if (!body || body.account !== id) return fail(403);
  const { action, role, team, target } = body;
  const owner = req.method === "PUT" ? id : body.owner;
  if (!uuid(owner)) return fail(400);
  const row: Row = (await rows(owner))[0] ?? {
    user_id: owner,
    revision: null,
    plans: [],
    teams: [],
    collaborators: [],
  };
  const joining = req.method === "POST" && (action === "accept" || action === "preview");
  if (
    !joining &&
    owner !== id &&
    !row.teams.some((t) => t.id === team && t.members.some((m) => m.id === id))
  )
    return fail(403);
  if (!joining && row.revision !== body.revision) return fail(409);
  let link: string | undefined;
  let joined: string | undefined;
  if (req.method === "PUT") {
    const plans: Trip[] = body.plans;
    if (
      !Array.isArray(plans) ||
      !plans.every((p) => valid(p) && !p.id.startsWith("shared:")) ||
      new Set(plans.map((p) => p.id)).size !== plans.length
    )
      return fail(400);
    for (const t of row.teams) {
      const prior = row.plans.find((p) => p.id === t.trip);
      const next = plans.find((p) => p.id === t.trip);
      if (prior && next && !keepsDecisions(t, prior, next)) return fail(403);
      const common = (p: Trip) =>
        JSON.stringify([p.items, p.name, p.start, p.days, p.budget, p.people]);
      if (next && prior && common(prior) !== common(next)) notify(t, id, "updated the itinerary");
    }
    row.plans = plans;
    row.teams = row.teams.filter((t) => plans.some((p) => p.id === t.trip));
  } else {
    let t = row.teams.find((x) => x.id === team);
    if ((action === "invite" || action === "start-group") && owner === id) {
      if (
        !row.plans.some((p) => p.id === body.trip) ||
        (action === "invite" && !["Viewer", "Editor"].includes(role))
      )
        return fail(400);
      t = row.teams.find((x) => x.trip === body.trip);
      if (!t) {
        t = { id: crypto.randomUUID(), trip: body.trip, invites: [], members: [] };
        row.teams.push(t);
      }
      if (action === "invite") {
        t.invites = active(t);
        if (t.invites.length >= 20) return fail(429);
        const token = randomBytes(32).toString("hex");
        t.invites.push({
          id: crypto.randomUUID(),
          role,
          digest: hash(token),
          expires: Date.now() + 604800000,
        });
        link = [id, t.id, token].join(".");
      }
    } else if (!t) return fail(404);
    else if (joining) {
      const invite = active(t).find(
        (i) => typeof body.token === "string" && i.digest === hash(body.token),
      );
      if (!invite || owner === id || t.members.some((m) => m.id === id) || t.members.length >= 50)
        return fail(403);
      if (action === "preview")
        return reply({ name: row.plans.find((p) => p.id === t?.trip)?.name, role: invite.role });
      if (typeof body.name !== "string" || !body.name.trim() || body.name.length > 60)
        return fail(400);
      t.members.push({ id, name: body.name.trim(), role: invite.role });
      t.invites = t.invites.filter((i) => i !== invite);
      notify(t, id, "joined the trip");
      joined = "shared:" + t.id;
    } else if (action === "group") {
      const trip = row.plans.find((p) => p.id === t?.trip);
      if (!trip || !body.operation || typeof body.operation !== "object") return fail(400);
      const result = groupAction(t, trip, owner, id, body.operation);
      if (result !== 200) return fail(result);
    } else if (action === "edit" || action === "personal") {
      const m = t.members.find((m) => m.id === id);
      const tripId = t.trip;
      const original = row.plans.find((p) => p.id === tripId);
      const plan: Trip = body.plan;
      if (!m || !original || (action === "edit" && m.role !== "Editor")) return fail(403);
      if (!valid(plan) || plan.id !== "shared:" + t.id) return fail(400);
      m.personal = { ...m.personal, notes: plan.notes, bags: plan.bags };
      if (action === "edit") {
        m.personal = { notes: plan.notes, bags: plan.bags, home: plan.home };
        if (!keepsDecisions(t, original, plan)) return fail(403);
        const updated = {
          ...original,
          items: plan.items,
          budget: plan.budget,
          name: plan.name,
          start: plan.start,
          days: plan.days,
          people: plan.people,
          revisions:
            plan.days === original.days
              ? [
                  { at: new Date().toISOString(), items: original.items, budget: original.budget },
                  ...(original.revisions ?? []),
                ].slice(0, 5)
              : [],
        };
        if (
          !valid(updated) ||
          Buffer.byteLength(JSON.stringify(row.plans.map((p) => (p === original ? updated : p)))) >
            1900000
        )
          return fail(400);
        notify(t, id, "updated the itinerary");
        row.plans = row.plans.map((p) => (p === original ? updated : p));
      }
    } else if (owner !== id) return fail(403);
    else if (action === "revoke") t.invites = t.invites.filter((i) => i.id !== target);
    else if (action === "remove") {
      const removed = t.members.find((m) => m.id === target);
      if (!removed) return fail(404);
      notify(t, id, "removed a member");
      const b = t.board!;
      b.former = b.former.filter((m) => m.id !== target).concat({ id: target, name: removed.name });
      b.votes = b.votes.filter((v) => v.user !== target);
      for (const g of b.gear) if (g.assigned === target) g.assigned = "";
      t.members = t.members.filter((m) => m.id !== target);
    } else if (action === "role" && ["Viewer", "Editor"].includes(role)) {
      const m = t.members.find((m) => m.id === target);
      if (!m) return fail(404);
      m.role = role;
    } else return fail(400);
  }
  const revision = await commit(row);
  return revision ? reply({ revision, link, joined }) : fail(409);
}
async function route(req: Request) {
  try {
    return await handle(req);
  } catch (e) {
    return fail(e instanceof SyntaxError ? 400 : 503);
  }
}
export { route as GET, route as PUT, route as POST };
