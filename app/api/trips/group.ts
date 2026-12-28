import type { Team } from "../../trips/members-model";
import type { Trip } from "../../trips/model";
import { emptyBoard, ledger } from "../../trips/group-model";
export function notify(t: Team, user: string, text: string) {
  const b = (t.board ??= emptyBoard());
  b.events.unshift({ id: crypto.randomUUID(), user, text, at: new Date().toISOString() });
  b.events.length = Math.min(b.events.length, 60);
}
export function groupAction(
  t: Team,
  trip: Trip,
  owner: string,
  user: string,
  data: Record<string, unknown>,
) {
  const member = t.members.find((m) => m.id === user);
  if (user !== owner && !member) return 403;
  const edit = user === owner || member?.role === "Editor";
  const b = (t.board ??= emptyBoard());
  const ids = [owner, ...t.members.map((m) => m.id)];
  const { action, target, payer, assigned, choice } = data;
  const title = typeof data.title === "string" ? data.title.trim() : "";
  const activity = trip.items.find((i) => i.id === target);
  const id = crypto.randomUUID();
  if (action === "read") {
    t.seen = { ...t.seen, [user]: b.events[0]?.id ?? "" };
    return 200;
  }
  if (action === "comment") {
    if (!title || title.length > 500 || b.comments.length >= 300 || (target && !activity))
      return 400;
    b.comments.unshift({
      id,
      user,
      text: title,
      at: new Date().toISOString(),
      activity: activity?.id ?? "",
    });
    notify(t, user, activity ? "commented on " + activity.title : "posted a comment");
  } else if (action === "uncomment") {
    const c = b.comments.find((c) => c.id === target);
    if (!c || (user !== owner && c.user !== user)) return 403;
    b.comments = b.comments.filter((x) => x !== c);
  } else if (action === "confirm-activity" || action === "reopen-activity") {
    if (user !== owner) return 403;
    if (!activity || activity.type !== "Activity") return 400;
    const decisions = (b.decisions ??= []);
    const decision = decisions.find((d) => d.activity === activity.id);
    if (action === "confirm-activity") {
      if (decision || !b.votes.some((v) => v.activity === activity.id && v.choice === "Yes"))
        return 400;
      decisions.push({ activity: activity.id, wasLocked: !!activity.locked });
      activity.locked = true;
      notify(t, user, "confirmed the group activity · " + activity.title);
    } else {
      if (!decision) return 400;
      b.decisions = decisions.filter((d) => d !== decision);
      activity.locked = decision.wasLocked;
      notify(t, user, "reopened voting · " + activity.title);
    }
  } else if (action === "vote") {
    if (b.decisions?.some((d) => d.activity === target)) return 403;
    if (
      !activity ||
      activity.type !== "Activity" ||
      (choice !== "Yes" && choice !== "No" && choice !== "")
    )
      return 400;
    b.votes = b.votes.filter((v) => v.user !== user || v.activity !== target);
    if (choice) b.votes.push({ activity: activity.id, user, choice });
    notify(t, user, (choice ? "voted on " : "withdrew a vote on ") + activity.title);
  } else if (action === "packed") {
    const g = b.gear.find((x) => x.id === target);
    if (!g || (!edit && g.assigned !== user)) return 403;
    g.packed = !g.packed;
    notify(t, user, (g.packed ? "packed " : "unpacked ") + g.title);
  } else if (!edit) return 403;
  else if (action === "gear") {
    if (
      !title ||
      title.length > 90 ||
      b.gear.length >= 200 ||
      typeof assigned !== "string" ||
      (assigned && !ids.includes(assigned))
    )
      return 400;
    b.gear.push({ id, title, assigned, packed: false });
    notify(t, user, "added " + title + " to group packing");
  } else if (action === "assign") {
    const g = b.gear.find((x) => x.id === target);
    if (!g || typeof assigned !== "string" || (assigned && !ids.includes(assigned))) return 400;
    g.assigned = assigned;
    notify(t, user, "changed the assignment for " + g.title);
  } else if (action === "ungear") {
    b.gear = b.gear.filter((x) => x.id !== target);
    notify(t, user, "removed a group packing item");
  } else if (action === "expense" || action === "settle") {
    if (b.payments.length >= 500 || typeof payer !== "string") return 400;
    const transfer = action === "settle";
    const people = typeof data.people === "string" ? data.people.split(",") : [];
    const cents =
      typeof data.amount === "string" && /^\d{1,9}(\.\d{1,2})?$/.test(data.amount)
        ? Math.round(Number(data.amount) * 100)
        : 0;
    if (!cents || !people.length || new Set(people).size !== people.length) return 400;
    if (transfer) {
      if (
        people.length !== 1 ||
        !ledger(b.payments).transfers.some(
          (x) => x.from === payer && x.to === people[0] && x.cents === cents,
        )
      )
        return 400;
    } else if (
      !title ||
      title.length > 100 ||
      !ids.includes(payer) ||
      !people.every((p) => ids.includes(p))
    )
      return 400;
    b.payments.push({ id, title: transfer ? "Settlement" : title, cents, payer, people, transfer });
    notify(t, user, transfer ? "recorded a settlement" : "added an expense · " + title);
  } else if (action === "undo-payment") {
    if (!b.payments.length || b.payments.at(-1)?.id !== target) return 400;
    b.payments.pop();
    notify(t, user, "undid the last payment");
  } else return 400;
  return 200;
}
