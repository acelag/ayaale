"use client";
import { useState, type FormEvent } from "react";
import Link from "next/link";
import { emptyBoard, ledger } from "./group-model";
import type { Access } from "./members-model";
import type { Manage } from "./members";
import type { Trip } from "./model";
import "./group.css";

const money = (n: number) =>
  "LKR " + (n / 100).toLocaleString("en-US", { maximumFractionDigits: 2 });
const date = (at: string) =>
  new Date(at).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
export function unread(team: Access | undefined, account?: string) {
  const events = team?.board?.events ?? [];
  const seen = team?.seen;
  const i = events.findIndex((e) => e.id === seen);
  return events.slice(0, i < 0 ? events.length : i).filter((e) => e.user !== account).length;
}
export default function Group({
  trip,
  team,
  account,
  manage,
  busy,
}: {
  trip: Trip;
  team?: Access;
  account?: string;
  manage: Manage;
  busy: boolean;
}) {
  const [tab, open] = useState("Expenses");
  const [split, setSplit] = useState("");
  const [error, warn] = useState("");
  if (!account)
    return (
      <p>
        <Link href="/account">Sign in</Link> and import your browser trip to plan together.
      </p>
    );
  if (!team)
    return (
      <div className="group-space">
        <h2>Plan together</h2>
        <p>
          Create a group for this trip, then use Trip members above to invite your travel
          companions.
        </p>
        <button
          className="primary"
          disabled={busy}
          onClick={() => void manage({ action: "start-group", trip: trip.id })}
        >
          Create group
        </button>
      </div>
    );
  const b = team.board ?? emptyBoard();
  const edit = team.role !== "Viewer";
  const { roster } = team;
  const name = (id: string) =>
    id === account
      ? "You"
      : (roster.find((m) => m.id === id)?.name ??
        b.former.find((m) => m.id === id)?.name ??
        "Former member");
  const { transfers, balances } = ledger(b.payments);
  const count = unread(team, account);
  async function run(operation: Record<string, string>) {
    warn("");
    const ok = await manage({ action: "group", operation });
    if (!ok) warn("Could not save this change. Check the trip for updates and retry.");
    return ok;
  }
  async function submit(e: FormEvent<HTMLFormElement>, action: string) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    const fields = Object.fromEntries([...data.entries()].map(([k, v]) => [k, String(v)]));
    if (action === "expense" && !data.has("people")) {
      warn("Select at least one person to split this expense.");
      return;
    }
    if (await run({ action, ...fields, people: data.getAll("people").join(",") })) {
      form.reset();
      if (action === "expense") setSplit("");
    }
  }
  const options = roster.map((m) => (
    <option value={m.id} key={m.id}>
      {name(m.id)}
    </option>
  ));
  const activities = trip.items
    .filter((i) => i.type === "Activity")
    .sort((a, b) => a.day - b.day || a.time.localeCompare(b.time));
  const tallies = activities.map((a) => {
    const votes = b.votes.filter((v) => v.activity === a.id);
    return {
      id: a.id,
      yes: votes.filter((v) => v.choice === "Yes").length,
      pending: roster.filter((m) => !votes.some((v) => v.user === m.id)).map((m) => name(m.id)),
    };
  });
  const closed = new Set(b.decisions?.map((d) => d.activity));
  const openVotes = tallies.filter((t) => !closed.has(t.id));
  const most = Math.max(0, ...openVotes.map((t) => t.yes));
  const leaders = openVotes.filter((t) => t.yes === most);
  const paid = b.payments.filter((p) => !p.transfer).reduce((n, p) => n + p.cents, 0);
  const net = balances.get(account) ?? 0;
  return (
    <div className="group-space">
      <div className="group-top">
        <h2>Group</h2>
        <span>
          {roster.length} {roster.length === 1 ? "member" : "members"}
        </span>
      </div>
      <div className="group-tabs">
        {["Expenses", "Votes", "Comments", "Group packing", "Updates"].map((x) => (
          <button
            key={x}
            aria-pressed={tab === x}
            onClick={() => {
              open(x);
              warn("");
            }}
          >
            {x}
            {x === "Updates" && count > 0 ? " · " + count : ""}
          </button>
        ))}
      </div>
      {error && <p role="alert">{error}</p>}
      <fieldset disabled={busy}>
        {tab === "Expenses" && (
          <>
            <div className="group-total">
              <div>
                Group expenses<strong>{money(paid)}</strong>
              </div>
              <div>
                {net < 0 ? "You owe" : net > 0 ? "You’re owed" : "Your balance"}
                <strong>{money(Math.abs(net))}</strong>
              </div>
            </div>
            <p>Split actual expenses here. This ledger is separate from the itinerary budget.</p>
            {transfers.map((x) => (
              <div className="group-row" key={x.from + x.to}>
                <strong>
                  {name(x.from)} → {name(x.to)}
                </strong>
                {money(x.cents)}
                {edit && (
                  <button
                    onClick={() => {
                      if (
                        confirm(
                          "Record that " +
                            name(x.from) +
                            " paid " +
                            name(x.to) +
                            " " +
                            money(x.cents) +
                            " outside Ayaale?",
                        )
                      )
                        void run({
                          action: "settle",
                          payer: x.from,
                          people: x.to,
                          amount: (x.cents / 100).toFixed(2),
                        });
                    }}
                  >
                    Mark paid
                  </button>
                )}
              </div>
            ))}
            {!!b.payments.length && !transfers.length && <p>All balances settled.</p>}
            {edit && (
              <form
                onReset={() => setSplit("")}
                onSubmit={(e) => submit(e, "expense")}
                onChange={(e) => {
                  const data = new FormData(e.currentTarget);
                  const n = data.getAll("people").length;
                  const cents = Math.round(Number(data.get("amount")) * 100);
                  const low = n ? Math.floor(cents / n) : 0;
                  setSplit(
                    !n
                      ? "Choose who shares this expense."
                      : cents > 0
                        ? n +
                          (n === 1 ? " person · " : " people · ") +
                          money(low) +
                          (cents % n ? " to " + money(low + 1) : "") +
                          " each"
                        : "",
                  );
                }}
              >
                <h3>Add expense</h3>
                <input
                  name="title"
                  aria-label="Expense name"
                  required
                  maxLength={100}
                  placeholder="Lunch, taxi, tickets…"
                />
                <div className="group-pair">
                  <label>
                    Amount (LKR)
                    <input
                      name="amount"
                      required
                      type="number"
                      min=".01"
                      max="999999999.99"
                      step=".01"
                      inputMode="decimal"
                    />
                  </label>
                  <label>
                    Paid by
                    <select name="payer" defaultValue={account}>
                      {options}
                    </select>
                  </label>
                </div>
                <strong>Split equally between</strong>
                <div className="group-choices">
                  {roster.map((m) => (
                    <label key={m.id}>
                      <input name="people" type="checkbox" value={m.id} defaultChecked />
                      {name(m.id)}
                    </label>
                  ))}
                </div>
                <output aria-live="polite">{split}</output>
                <button className="primary">Add expense</button>
              </form>
            )}
            {b.payments.length > 0 && <h3>Payment history</h3>}
            {b.payments
              .slice()
              .reverse()
              .map((p, i) => (
                <div key={p.id} className="group-row">
                  <div>
                    <strong>{p.title}</strong>
                    <small>
                      {name(p.payer)} paid · {p.people.map(name).join(", ")}
                    </small>
                  </div>
                  {money(p.cents)}
                  {edit && !i && (
                    <button
                      onClick={() => {
                        if (confirm("Undo the last payment record?"))
                          void run({ action: "undo-payment", target: p.id });
                      }}
                    >
                      Undo
                    </button>
                  )}
                </div>
              ))}
          </>
        )}
        {tab === "Votes" && (
          <>
            <p>
              {activities.length
                ? "Vote on activities. Tap your selection again to withdraw it. The organiser can confirm an activity with a Yes vote. Confirming closes its vote and keeps it on the itinerary."
                : "Add an activity to the itinerary to start voting."}
            </p>
            {activities.map((a, index) => (
              <div className="group-row" key={a.id}>
                <div>
                  <small>
                    Day {a.day + 1} · {a.time}
                  </small>
                  <strong>{a.title}</strong>
                  {closed.has(a.id) ? (
                    <small className="font-semibold text-emerald-800">Confirmed by organiser</small>
                  ) : (
                    <>
                      {most > 0 && tallies[index].yes === most && (
                        <small>{leaders.length > 1 ? "Joint favourite" : "Most yes votes"}</small>
                      )}
                      <small>
                        {tallies[index].pending.length
                          ? "Waiting for " + tallies[index].pending.join(", ")
                          : "Everyone has voted"}
                      </small>
                    </>
                  )}
                </div>
                {["Yes", "No"].map((choice) => {
                  const votes = b.votes.filter((v) => v.activity === a.id && v.choice === choice);
                  const mine = votes.some((v) => v.user === account);
                  return (
                    <button
                      key={choice}
                      disabled={closed.has(a.id)}
                      aria-pressed={mine}
                      onClick={() =>
                        void run({ action: "vote", target: a.id, choice: mine ? "" : choice })
                      }
                    >
                      {choice} · {votes.length}
                    </button>
                  );
                })}
                {team.role === "Owner" && (closed.has(a.id) || tallies[index].yes > 0) && (
                  <button
                    className="primary"
                    onClick={() => {
                      const reopen = closed.has(a.id);
                      if (
                        confirm(
                          reopen
                            ? `Reopen voting for “${a.title}”? Previous votes will be kept.`
                            : `Confirm “${a.title}” for everyone on day ${a.day + 1}? This closes voting and protects the stop during regeneration. It does not make a booking.`,
                        )
                      )
                        void run({
                          action: reopen ? "reopen-activity" : "confirm-activity",
                          target: a.id,
                        });
                    }}
                  >
                    {closed.has(a.id) ? "Reopen voting" : "Confirm activity"}
                  </button>
                )}
              </div>
            ))}
          </>
        )}
        {tab === "Comments" && (
          <>
            <form onSubmit={(e) => submit(e, "comment")}>
              <select name="target" aria-label="Comment about">
                <option value="">Whole trip</option>
                {activities.map((a) => (
                  <option key={a.id} value={a.id}>
                    Day {a.day + 1} · {a.title}
                  </option>
                ))}
              </select>
              <textarea
                name="title"
                required
                maxLength={500}
                aria-label="Comment"
                placeholder="Write to everyone on this trip…"
                rows={3}
              />
              <button className="primary">Post comment</button>
            </form>
            {b.comments.map((c) => (
              <div key={c.id} className="group-row">
                <div>
                  <strong>{name(c.user)}</strong> · {date(c.at)}
                  {c.activity && (
                    <small>
                      {activities.find((a) => a.id === c.activity)?.title ?? "Past activity"}
                    </small>
                  )}
                  <p>{c.text}</p>
                </div>
                {(c.user === account || team.role === "Owner") && (
                  <button
                    onClick={() => {
                      if (confirm("Delete this comment?"))
                        void run({ action: "uncomment", target: c.id });
                    }}
                  >
                    Delete
                  </button>
                )}
              </div>
            ))}
          </>
        )}
        {tab === "Group packing" && (
          <>
            <p>
              {b.gear.filter((g) => g.packed).length} of {b.gear.length} packed · Your personal list
              stays in Packing.
            </p>
            {edit && (
              <form onSubmit={(e) => submit(e, "gear")}>
                <input
                  name="title"
                  aria-label="Shared item"
                  placeholder="First aid kit, picnic mat…"
                  maxLength={90}
                  required
                />
                <select name="assigned" aria-label="Assign to">
                  <option value="">Unassigned</option>
                  {options}
                </select>
                <button className="primary">Add group item</button>
              </form>
            )}
            {b.gear.map((g) => (
              <div key={g.id} className="group-row">
                <label>
                  <input
                    type="checkbox"
                    checked={g.packed}
                    disabled={!edit && g.assigned !== account}
                    onChange={() => void run({ action: "packed", target: g.id })}
                  />
                  {g.title}
                </label>
                {edit ? (
                  <>
                    <select
                      aria-label={"Assign " + g.title}
                      value={g.assigned}
                      onChange={(e) =>
                        void run({ action: "assign", target: g.id, assigned: e.target.value })
                      }
                    >
                      <option value="">Unassigned</option>
                      {options}
                    </select>
                    <button
                      aria-label={"Remove " + g.title}
                      onClick={() => void run({ action: "ungear", target: g.id })}
                    >
                      Remove
                    </button>
                  </>
                ) : g.assigned ? (
                  name(g.assigned)
                ) : (
                  "Unassigned"
                )}
              </div>
            ))}
          </>
        )}
        {tab === "Updates" && (
          <>
            {count > 0 && (
              <button onClick={() => void run({ action: "read" })}>Mark all as read</button>
            )}
            {!b.events.length && <p>Group updates will appear here.</p>}
            {b.events.map((e) => (
              <div className="group-row" key={e.id}>
                <div>
                  <strong>{name(e.user)}</strong> {e.text}
                </div>
                <small>{date(e.at)}</small>
              </div>
            ))}
          </>
        )}
      </fieldset>
    </div>
  );
}
