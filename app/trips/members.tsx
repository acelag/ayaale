"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import type { Access } from "./members-model";
import "./members.css";
export function captureInvite() {
  const code = new URLSearchParams(location.hash.slice(1)).get("invite");
  try {
    if (code && /^[a-f0-9-]{36}\.[a-f0-9-]{36}\.[a-f0-9]{64}$/.test(code)) {
      sessionStorage.setItem("ayaale.invite", code);
      window.history.replaceState(null, "", location.pathname + location.search);
    }
    return sessionStorage.getItem("ayaale.invite") || "";
  } catch {
    return code ?? "";
  }
}
export function KeepInvitation() {
  useEffect(() => {
    captureInvite();
  }, []);
  return null;
}
export type Manage = (
  data: Record<string, string | Record<string, string>>,
) => Promise<string | undefined>;
export function Join({
  token,
  manage,
  account,
  name,
  busy,
  dismiss,
}: {
  token: string;
  manage: Manage;
  account?: string;
  /** What they like to be called, to start the form with. */
  name: string;
  busy: boolean;
  dismiss: () => void;
}) {
  const [owner, team, secret] = token.split(".");
  const [details, setDetails] = useState<{ name: string; role: string } | null>();
  useEffect(() => {
    if (!account) return;
    const controller = new AbortController();
    fetch("/api/trips", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({ action: "preview", account, owner, team, token: secret }),
    })
      .then(async (r) => {
        const info = r.ok ? await r.json() : null;
        if (!controller.signal.aborted) setDetails(info);
      })
      .catch(() => {
        if (!controller.signal.aborted) setDetails(null);
      });
    return () => controller.abort();
  }, [account, owner, team, secret]);
  return (
    <section className="team-box">
      <h2>Trip invitation</h2>
      {account && (
        <strong>
          {details
            ? details.name + " · " + details.role
            : details === null
              ? "Invitation unavailable. Request a fresh link from the owner."
              : "Checking link…"}
        </strong>
      )}
      <p>
        Join a shared itinerary. The owner will see your display name and can change or remove your
        access.
      </p>
      {account ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void manage({
              action: "accept",
              owner,
              team,
              token: secret,
              name: String(new FormData(e.currentTarget).get("name")),
            });
          }}
        >
          <input
            key={name}
            name="name"
            required
            defaultValue={name}
            aria-label="Display name"
            placeholder="Your display name"
            maxLength={60}
          />
          <button className="primary" disabled={busy || !details}>
            Join trip
          </button>
        </form>
      ) : (
        <Link href="/account">Sign in or register to join →</Link>
      )}
      <button disabled={busy} onClick={dismiss}>
        Dismiss invitation
      </button>
    </section>
  );
}
export function Members({
  access,
  account,
  busy,
  manage,
  trip,
}: {
  access?: Access;
  account?: string;
  busy: boolean;
  manage: Manage;
  trip: string;
}) {
  const [link, setLink] = useState("");
  const [copied, copy] = useState(false);
  const [role, change] = useState("Viewer");
  const members = access?.members ?? [];
  if (access && access.role !== "Owner")
    return (
      <div className="team-role">Shared with me · {access.role} · Your packing list is private</div>
    );
  return (
    <details className="team-box">
      <summary>
        <svg
          width="21"
          height="21"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth="1.7"
          aria-hidden="true"
        >
          <circle cx="9" cy="7" r="4" />
          <path d="M2 21v-2a7 6 0 0 1 14 0v2M16 4a4 4 0 0 1 0 7m2 3q4 1 4 7" />
        </svg>
        Trip members · {members.length + 1}
        <b>+ Invite</b>
      </summary>
      {!account ? (
        <p>
          <Link href="/account">Sign in</Link>, then import your browser trips in My Trips to invite
          members.
        </p>
      ) : (
        <>
          <p>
            Share the itinerary, activity notes, locations, bookings and spending. Packing, home
            pins and trip notes stay personal. Review activity details before sharing.
          </p>
          <div className="team-row">
            <strong>You</strong>Owner
          </div>
          {members.map((m) => (
            <div className="team-row" key={m.id}>
              <strong>
                {m.name} <small>· {m.id.slice(0, 6)}</small>
              </strong>
              <select
                disabled={busy}
                aria-label={"Role for " + m.name}
                value={m.role}
                onChange={(e) =>
                  void manage({ action: "role", target: m.id, role: e.target.value })
                }
              >
                <option>Viewer</option>
                <option>Editor</option>
              </select>
              <button
                disabled={busy}
                onClick={() => {
                  if (confirm("Remove " + m.name + " and their private trip data?"))
                    void manage({ action: "remove", target: m.id });
                }}
              >
                Remove
              </button>
            </div>
          ))}
          <h3>Invite by link</h3>
          <p>
            Anyone with this link can join once within 7 days. Editors can change plans, dates and
            costs. Viewers can browse the trip.
          </p>
          <div className="team-row">
            <select
              aria-label="Invitation role"
              value={role}
              onChange={(e) => {
                change(e.target.value);
                setLink("");
              }}
            >
              <option>Viewer</option>
              <option>Editor</option>
            </select>
            <button
              className="primary"
              disabled={busy}
              onClick={async () => {
                copy(false);
                setLink("");
                const code = await manage({ action: "invite", trip, role });
                if (code) setLink(location.origin + "/trips#invite=" + code);
              }}
            >
              Create link
            </button>
          </div>
          {link && (
            <div className="team-row">
              <input
                aria-label="Private invitation URL"
                readOnly
                value={link}
                onFocus={(e) => e.target.select()}
              />
              <button
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(link);
                    copy(true);
                  } catch {
                    alert("Select the link and copy it manually.");
                  }
                }}
              >
                {copied ? "Copied" : "Copy link"}
              </button>
              <a
                target="_blank"
                rel="noreferrer"
                href={"https://wa.me/?text=" + encodeURIComponent("Join my Ayaale trip " + link)}
              >
                WhatsApp ↗
              </a>
            </div>
          )}
          {access?.invites?.map((inv) => (
            <div className="team-row" key={inv.id}>
              <strong>
                {inv.role} link · expires {new Date(inv.expires).toLocaleString()}
              </strong>
              <button
                disabled={busy}
                onClick={() => {
                  setLink("");
                  void manage({ action: "revoke", target: inv.id });
                }}
              >
                Revoke
              </button>
            </div>
          ))}
        </>
      )}
    </details>
  );
}
