"use client";
import { useEffect, useState } from "react";
import type { Account, Part } from "../api/users/directory";
import type { Summary } from "../api/account/store";
import { Dialog } from "../admin/parts";
import HotelLogo from "../hotel-logo";
import "./users.css";

const filters = [
  "All accounts",
  "Partners",
  "Travellers",
  "Administrators",
  "Pending partners",
] as const;
type Filter = (typeof filters)[number];
const pageSize = 25;
/** What is being looked at. The dashboard keeps it while other sections are open. */
export type DirectoryView = { filter: Filter; search: string; page: number };
export const wholeDirectory: DirectoryView = { filter: "All accounts", search: "", page: 0 };
type Directory = { users: Account[]; missing: Part[]; local: boolean };
function matches(u: Account, filter: Filter) {
  switch (filter) {
    case "Partners":
      return u.hotel;
    case "Pending partners":
      return u.hotel && !u.approved && !u.declined;
    case "Travellers":
      return u.traveller;
    case "Administrators":
      return u.admin;
    default:
      return true;
  }
}
const date = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Colombo",
});
function showDate(value?: string) {
  return value && Number.isFinite(Date.parse(value)) ? date.format(new Date(value)) : "—";
}
export default function Users({
  view,
  setView,
}: {
  view: DirectoryView;
  setView: (view: DirectoryView) => void;
}) {
  const { filter, search, page } = view;
  const [data, setData] = useState<Directory>();
  const [revision, reload] = useState(0);
  const [error, fail] = useState(false);
  const [deleting, setDeleting] = useState<Account>();
  const [notice, setNotice] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/users", { cache: "no-store", signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) throw Error();
        const result = await res.json();
        if (!controller.signal.aborted) setData(result);
      })
      .catch(() => {
        if (!controller.signal.aborted) fail(true);
      });
    return () => controller.abort();
  }, [revision]);
  const refresh = () => {
    fail(false);
    setNotice("");
    setView({ ...view, page: 0 });
    setData(undefined);
    reload((n) => n + 1);
  };
  if (error)
    return (
      <div role="alert">
        Couldn’t load accounts.{" "}
        <button className="publish" onClick={refresh}>
          Try again
        </button>
      </div>
    );
  if (!data) return <p role="status">Loading accounts…</p>;
  const without = (part: Part) => data.missing.includes(part);
  const query = search.trim().toLowerCase();
  const results = data.users.filter(
    (u) =>
      matches(u, filter) &&
      !(filter === "Pending partners" && without("partner approvals")) &&
      [u.name, u.email, u.phone, u.location, u.id].some((v) => v.toLowerCase().includes(query)),
  );
  // Accounts may have gone since this page was last open.
  const from = Math.min(page, Math.max(0, Math.ceil(results.length / pageSize) - 1)) * pageSize;
  // An unknown approval must not look like a hotel that is waiting.
  const approval = (u: Account) =>
    u.approved
      ? "Approved"
      : u.declined
        ? "Declined"
        : without("partner approvals")
          ? "Approval unknown"
          : "Pending approval";
  return (
    <section className="sa-directory" aria-label="Account directory">
      <div className="directory-filters" role="group" aria-label="Filter accounts">
        {filters.map((f) => (
          <button
            key={f}
            aria-pressed={filter === f}
            onClick={() => setView({ ...view, filter: f, page: 0 })}
          >
            {f}{" "}
            <b>
              {f === "Pending partners" && without("partner approvals")
                ? "–"
                : data.users.filter((u) => matches(u, f)).length}
            </b>
          </button>
        ))}
      </div>
      <div className="directory-tools">
        <input
          type="search"
          value={search}
          onChange={(e) => setView({ ...view, search: e.target.value, page: 0 })}
          aria-label="Search accounts"
          placeholder="Search name, email, phone, location or ID"
        />
        <button onClick={refresh}>Refresh</button>
        <a href="#hotels">Manage partners →</a>
      </div>
      <p role="status" className="directory-notice">
        {notice}
      </p>
      {data.missing.length > 0 && (
        <p role="alert" className="directory-missing">
          Couldn’t load {new Intl.ListFormat("en-GB").format(data.missing)}. Some accounts or
          details may be missing.{" "}
          <button className="underline" onClick={refresh}>
            Try again
          </button>
        </p>
      )}
      {data.local && (
        <p>
          Local accounts and test logins only. Production registrations appear on the live site.
        </p>
      )}
      <div className="directory-table">
        <div className="directory-row directory-head" aria-hidden="true">
          <span>Account</span>
          <span>Role</span>
          <span>Status</span>
          <span>Joined</span>
          <span>Last sign-in</span>
          <span />
        </div>
        <ul>
          {results.slice(from, from + pageSize).map((u) => (
            <li key={u.id} className="directory-row">
              <div className="directory-identity">
                {u.logo ? (
                  <HotelLogo logo={u.logo} size={40} />
                ) : (
                  <span aria-hidden="true">
                    {(u.name === "Traveller" && u.email ? u.email : u.name)
                      .slice(0, 1)
                      .toUpperCase()}
                  </span>
                )}
                <div>
                  <strong>{u.name}</strong>
                  {u.email && <small>{u.email}</small>}
                  {u.phone && (
                    <small>
                      <a href={"tel:" + u.phone}>{u.phone}</a>
                    </small>
                  )}
                  {u.location && <small>{u.location}</small>}
                  {u.id !== "original-hotel" && !u.admin && (
                    <details>
                      <summary>Account ID</summary>
                      <small>{u.id}</small>
                    </details>
                  )}
                </div>
              </div>
              <div>
                {u.hotel && (
                  <span>
                    Partner
                    {!without("offers") &&
                      " · " + u.offers + (u.offers === 1 ? " offer" : " offers")}
                  </span>
                )}
                {u.traveller && <span>Traveller</span>}
                {u.admin && <span>Super Admin</span>}
                {!u.hotel && !u.traveller && !u.admin && <span>Role unknown</span>}
              </div>
              <div>
                {u.hotel && (
                  <span className="directory-tag" data-pending={!u.approved}>
                    {approval(u)}
                  </span>
                )}
                {u.confirmed !== undefined && (
                  <small>{u.confirmed ? "Email verified" : "Email unverified"}</small>
                )}
                {!u.hotel && u.confirmed === undefined && (
                  <span>{u.admin ? "Site login" : "—"}</span>
                )}
              </div>
              <div>
                <small className="directory-mobile">Joined</small>
                {showDate(u.joined)}
              </div>
              <div>
                <small className="directory-mobile">Last sign-in</small>
                {showDate(u.lastSeen)}
              </div>
              <div>
                {u.deletable && (
                  <button
                    className="directory-delete"
                    aria-label={"Delete account: " + (u.email || u.name)}
                    onClick={() => setDeleting(u)}
                  >
                    Delete
                  </button>
                )}
                {u.tester && <a href="#testers">Testers</a>}
              </div>
            </li>
          ))}
        </ul>
        {!results.length && <p>No accounts match this search or filter.</p>}
      </div>
      <div className="directory-tools">
        <span role="status">
          {results.length
            ? from + 1 + "–" + Math.min(from + pageSize, results.length) + " of " + results.length
            : "0 accounts"}
        </span>
        {results.length > pageSize && (
          <>
            <button
              disabled={!from}
              onClick={() => setView({ ...view, page: from / pageSize - 1 })}
            >
              Previous
            </button>
            <button
              disabled={from + pageSize >= results.length}
              onClick={() => setView({ ...view, page: from / pageSize + 1 })}
            >
              Next
            </button>
          </>
        )}
      </div>
      <p>
        Accounts with both roles appear in both filters. Offer counts exclude samples. Dates use Sri
        Lanka time.
      </p>
      {deleting && (
        <DeleteAccount
          account={deleting}
          close={() => setDeleting(undefined)}
          done={() => {
            setDeleting(undefined);
            setNotice((deleting.email || deleting.name) + " has been deleted.");
            reload((n) => n + 1);
          }}
        />
      )}
    </section>
  );
}

const count = (n: number, one: string) => n + " " + one + (n === 1 ? "" : "s");
async function ask(body: object) {
  const res = await fetch("/api/users", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const value = await res.json();
  if (!res.ok) throw Error(value.message);
  return value;
}
/** Says exactly what will go, and waits for the word to be typed. */
function DeleteAccount({
  account,
  close,
  done,
}: {
  account: Account;
  close: () => void;
  done: () => void;
}) {
  const { id } = account;
  const [holds, setHolds] = useState<Summary>();
  const [typed, type] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  useEffect(() => {
    let open = true;
    ask({ action: "summary", id })
      .then((value) => open && setHolds(value))
      .catch((e: Error) => open && setProblem(e.message));
    return () => {
      open = false;
    };
  }, [id]);
  async function remove() {
    setBusy(true);
    setProblem("");
    try {
      await ask({ action: "delete", id, confirm: typed });
      done();
    } catch (e) {
      setProblem(e instanceof Error ? e.message : "Could not delete the account. Try again.");
      setBusy(false);
    }
  }
  return (
    <Dialog title="Delete this account?" close={() => !busy && close()}>
      <form
        className="directory-dialog"
        onSubmit={(e) => {
          e.preventDefault();
          void remove();
        }}
      >
        <p>
          <strong>{account.email || account.name}</strong>
        </p>
        {holds ? (
          <>
            <p>This deletes, for good:</p>
            <ul>
              <li>their sign-in and saved offers</li>
              {holds.trips > 0 && (
                <li>
                  {count(holds.trips, "trip")}
                  {holds.shared > 0 && ", " + holds.shared + " shared with other people"}
                </li>
              )}
              {holds.joined > 0 && (
                <li>their place in {count(holds.joined, "trip")} shared by others</li>
              )}
              {holds.hotel && (
                <li>
                  their business profile
                  {holds.offers > 0 && " and " + count(holds.offers, "offer")}
                </li>
              )}
            </ul>
            <p>It can’t be undone. They aren’t emailed, and the newsletter is separate.</p>
            <label>
              Type “delete” to confirm
              <input
                value={typed}
                onChange={(e) => type(e.target.value)}
                autoComplete="off"
                autoCapitalize="none"
                disabled={busy}
              />
            </label>
          </>
        ) : (
          !problem && <p role="status">Checking what it holds…</p>
        )}
        {problem && <p role="alert">{problem}</p>}
        <div className="ha-choices">
          <button type="button" disabled={busy} onClick={close}>
            Cancel
          </button>
          <button
            className="danger"
            disabled={busy || !holds || typed.trim().toLowerCase() !== "delete"}
          >
            {busy ? "Deleting…" : "Delete account"}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
