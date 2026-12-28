"use client";
import { useEffect, useState } from "react";
import { money } from "../card";
import "./hotels.css";
type HotelRow = {
  id: string;
  email: string | null;
  name: string;
  approved: boolean;
  joined: string;
  offers: number;
};
type OfferRow = {
  id: string;
  name: string;
  city: string;
  kind: string;
  room: string;
  meal: string;
  rate: number;
  discount: number;
  phone: string;
  sample: boolean;
  hotel: string;
  status: string;
};
type Data = { hotels: HotelRow[]; offers: OfferRow[] };
const joined = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "Asia/Colombo" });
export default function Hotels() {
  const [data, setData] = useState<Data>();
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState("");
  useEffect(() => {
    const c = new AbortController();
    fetch("/api/hotels", { signal: c.signal, cache: "no-store" })
      .then(async (r) => {
        const value = await r.json();
        if (!r.ok) throw Error(value.message);
        setData(value);
      })
      .catch((e) => {
        if (!c.signal.aborted)
          setNotice(e instanceof Error ? e.message : "Could not load hotels. Refresh to retry.");
      });
    return () => c.abort();
  }, []);
  async function send(body: object, done: string) {
    setBusy(true);
    setNotice("");
    try {
      const r = await fetch("/api/hotels", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const value = await r.json();
      if (r.ok) setData(value);
      setNotice(r.ok ? done : value.message);
    } catch {
      setNotice("Could not save the change. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }
  const label = (h: HotelRow) => h.name || h.email || "Unnamed hotel";
  function approve(h: HotelRow, approved: boolean) {
    if (
      !approved &&
      !confirm("Withdraw approval for " + label(h) + "? Its offers will be hidden from visitors.")
    )
      return;
    void send(
      { action: "approval", id: h.id, approved },
      label(h) + (approved ? " approved." : " is waiting for approval again."),
    );
  }
  function remove(o: OfferRow) {
    if (!confirm("Remove " + o.name + " (" + o.room + ")? This cannot be undone.")) return;
    void send({ action: "remove-offer", id: o.id }, o.name + " removed.");
  }
  const row = (h: HotelRow) => (
    <li key={h.id}>
      <div>
        <strong>{label(h)}</strong>
        <small>
          {[
            h.name && h.email,
            h.offers + (h.offers === 1 ? " offer" : " offers"),
            h.joined && "Joined " + joined.format(new Date(h.joined)),
          ]
            .filter(Boolean)
            .join(" · ")}
        </small>
      </div>
      <button
        type="button"
        className={h.approved ? undefined : "approve"}
        disabled={busy}
        aria-label={(h.approved ? "Withdraw approval for " : "Approve ") + label(h)}
        onClick={() => approve(h, !h.approved)}
      >
        {h.approved ? "Withdraw approval" : "Approve"}
      </button>
    </li>
  );
  const waiting = data?.hotels.filter((h) => !h.approved) ?? [];
  const approved = data?.hotels.filter((h) => h.approved) ?? [];
  const term = query.trim().toLowerCase();
  const offers = (data?.offers ?? []).filter((o) =>
    [o.name, o.city, o.hotel, o.status].some((v) => v.toLowerCase().includes(term)),
  );
  return (
    <section className="hotels-admin">
      <p role="status">{notice || (data ? "" : "Loading hotels…")}</p>
      {data && (
        <>
          <h2>Waiting for approval ({waiting.length})</h2>
          {waiting.length ? <ul>{waiting.map(row)}</ul> : <p>No hotels are waiting.</p>}
          <h2>Approved hotels ({approved.length})</h2>
          {approved.length ? <ul>{approved.map(row)}</ul> : <p>No approved hotels yet.</p>}
          <h2>All offers ({data.offers.length})</h2>
          <input
            type="search"
            aria-label="Search all offers"
            placeholder="Search by offer, city, hotel or status"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {!offers.length && <p>No matching offers.</p>}
          <ul>
            {offers.map((o) => (
              <li key={o.id}>
                <div>
                  <strong>{o.name}</strong>
                  <small>
                    {o.kind} · {o.city} · {o.room} · {o.meal} · LKR {money(o.rate)} less{" "}
                    {o.discount}%
                  </small>
                  <small>
                    {o.hotel}
                    {o.phone && " · " + o.phone}
                    {o.sample && " · Sample"}
                  </small>
                </div>
                <span className="state" data-waiting={o.status === "Awaiting approval"}>
                  {o.status}
                </span>
                <button
                  type="button"
                  className="danger"
                  disabled={busy}
                  aria-label={"Remove " + o.name}
                  onClick={() => remove(o)}
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
