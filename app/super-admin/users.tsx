"use client";
import { useEffect, useState } from "react";
import type { Account } from "../api/users/directory";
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
function matches(u: Account, filter: Filter) {
  switch (filter) {
    case "Hotels":
      return u.hotel;
    case "Pending hotels":
      return u.hotel && !u.approved;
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
export default function Users() {
  const [data, setData] = useState<{ users: Account[]; local: boolean }>();
  const [revision, reload] = useState(0);
  const [error, fail] = useState(false);
  const [filter, setFilter] = useState<Filter>("All accounts");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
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
    setPage(0);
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
  const query = search.trim().toLowerCase();
  const results = data.users.filter(
    (u) =>
      matches(u, filter) &&
      [u.name, u.email, u.location, u.id].some((v) => v.toLowerCase().includes(query)),
  );
  const from = page * pageSize;
  return (
    <section className="sa-directory" aria-label="Account directory">
      <div className="directory-filters" role="group" aria-label="Filter accounts">
        {filters.map((f) => (
          <button
            key={f}
            aria-pressed={filter === f}
            onClick={() => {
              setFilter(f);
              setPage(0);
            }}
          >
            {f} <b>{data.users.filter((u) => matches(u, f)).length}</b>
          </button>
        ))}
      </div>
      <div className="directory-tools">
        <input
          type="search"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(0);
          }}
          aria-label="Search accounts"
          placeholder="Search name, email, location or ID"
        />
        <button onClick={refresh}>Refresh</button>
        <a href="#hotels">Manage hotels →</a>
      </div>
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
                    Hotel · {u.offers} {u.offers === 1 ? "offer" : "offers"}
                  </span>
                )}
                {u.traveller && <span>Traveller</span>}
                {u.admin && <span>Super Admin</span>}
              </div>
              <div>
                {u.hotel && (
                  <span className="directory-tag" data-pending={!u.approved}>
                    {u.approved ? "Approved" : "Pending approval"}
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
            <button disabled={!page} onClick={() => setPage(page - 1)}>
              Previous
            </button>
            <button disabled={from + pageSize >= results.length} onClick={() => setPage(page + 1)}>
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
