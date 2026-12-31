"use client";
import { useEffect, useState } from "react";
import type { Account, Part } from "../api/users/directory";
import HotelLogo from "../hotel-logo";
import "./users.css";

const filters = [
  "All accounts",
  "Hotels",
  "Travellers",
  "Administrators",
  "Pending hotels",
] as const;
type Filter = (typeof filters)[number];
const pageSize = 25;
/** What is being looked at. The dashboard keeps it while other sections are open. */
export type DirectoryView = { filter: Filter; search: string; page: number };
export const wholeDirectory: DirectoryView = { filter: "All accounts", search: "", page: 0 };
type Directory = { users: Account[]; missing: Part[]; local: boolean };
function matches(u: Account, filter: Filter) {
  switch (filter) {
    case "Hotels":
      return u.hotel;
    case "Pending hotels":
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
      !(filter === "Pending hotels" && without("hotel approvals")) &&
      [u.name, u.email, u.location, u.id].some((v) => v.toLowerCase().includes(query)),
  );
  // Accounts may have gone since this page was last open.
  const from = Math.min(page, Math.max(0, Math.ceil(results.length / pageSize) - 1)) * pageSize;
  // An unknown approval must not look like a hotel that is waiting.
  const approval = (u: Account) =>
    u.approved
      ? "Approved"
      : u.declined
        ? "Declined"
        : without("hotel approvals")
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
              {f === "Pending hotels" && without("hotel approvals")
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
          placeholder="Search name, email, location or ID"
        />
        <button onClick={refresh}>Refresh</button>
        <a href="#hotels">Manage hotels →</a>
      </div>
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
                    Hotel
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
    </section>
  );
}
