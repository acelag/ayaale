"use client";
import HotelLogo from "../hotel-logo";
import { useEffect, useState } from "react";
import { Dialog } from "../admin/parts";
import { money } from "../card";
import "./hotels.css";
type HotelRow = {
  id: string;
  email: string | null;
  name: string;
  logo?: string;
  approved: boolean;
  joined: string;
  offers: number;
};
type OfferRow = {
  id: string;
  name: string;
  logo?: string;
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
type Asking = { hotel: HotelRow } | { offer: OfferRow };
/** The most pressing first. */
const states = ["Awaiting approval", "Published", "Scheduled", "Paused", "Expired"];
export default function Hotels({ onWaiting }: { onWaiting: (count: number) => void }) {
  const [data, setData] = useState<Data>();
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState("");
  const [state, setState] = useState("");
  const [asking, setAsking] = useState<Asking>();
  useEffect(() => {
    if (data) onWaiting(data.hotels.filter((h) => !h.approved).length);
  }, [data, onWaiting]);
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
    setAsking(undefined);
    void send(
      { action: "approval", id: h.id, approved },
      label(h) + (approved ? " approved." : " is waiting for approval again."),
    );
  }
  function remove(o: OfferRow) {
    setAsking(undefined);
    void send({ action: "remove-offer", id: o.id }, o.name + " removed.");
  }
  const row = (h: HotelRow) => (
    <li key={h.id}>
      <div>
        <strong>
          <HotelLogo logo={h.logo} size={30} />
          {label(h)}
        </strong>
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
        onClick={() => (h.approved ? setAsking({ hotel: h }) : approve(h, true))}
      >
        {h.approved ? "Withdraw approval" : "Approve"}
      </button>
    </li>
  );
  const waiting = data?.hotels.filter((h) => !h.approved) ?? [];
  const approved = data?.hotels.filter((h) => h.approved) ?? [];
  const term = query.trim().toLowerCase();
  const all = data?.offers ?? [];
  const count = (s: string) => all.filter((o) => o.status === s).length;
  // Removing the last offer in a group shows them all again.
  const shown = state && count(state) ? state : "";
  const offers = all.filter(
    (o) =>
      (!shown || o.status === shown) &&
      [o.name, o.room, o.city, o.kind, o.hotel, o.status].some((v) =>
        v.toLowerCase().includes(term),
      ),
  );
  return (
    <section className="hotels-admin">
      <p role="status">{notice || (data ? "" : "Loading hotels…")}</p>
      {data && (
        <>
          <h2>
            Waiting for approval <small>{waiting.length}</small>
          </h2>
          {waiting.length ? (
            <ul className="waiting">{waiting.map(row)}</ul>
          ) : (
            <p className="none">You’re up to date. New hotels will appear here.</p>
          )}
          <h2>
            Approved hotels <small>{approved.length}</small>
          </h2>
          {approved.length ? (
            <ul>{approved.map(row)}</ul>
          ) : (
            <p className="none">No approved hotels yet.</p>
          )}
          <h2>
            Offers <small>{all.length}</small>
          </h2>
          <div className="offer-tools">
            <div role="group" aria-label="Show offers">
              {["", ...states.filter(count)].map((s) => (
                <button
                  key={s}
                  type="button"
                  aria-pressed={shown === s}
                  onClick={() => setState(s)}
                >
                  {s || "All"} <span>{s ? count(s) : all.length}</span>
                </button>
              ))}
            </div>
            <input
              type="search"
              aria-label="Search all offers"
              placeholder="Search offer, hotel or town"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          {!offers.length && (
            <p className="none">{all.length ? "No offers match." : "No offers yet."}</p>
          )}
          <ul>
            {offers.map((o) => (
              <li key={o.id}>
                <div>
                  <strong>
                    <HotelLogo logo={o.logo} />
                    {o.name}
                  </strong>
                  <small>
                    {o.room} · {o.meal} · LKR {money(o.rate)} less {o.discount}%
                  </small>
                  <small>
                    {[o.kind, o.city, o.hotel !== o.name && o.hotel, o.phone, o.sample && "Sample"]
                      .filter(Boolean)
                      .join(" · ")}
                  </small>
                </div>
                <span className="state" data-state={o.status}>
                  {o.status}
                </span>
                <button
                  type="button"
                  className="danger"
                  disabled={busy}
                  aria-label={"Remove " + o.name}
                  onClick={() => setAsking({ offer: o })}
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      {asking && (
        <Dialog
          title={"hotel" in asking ? "Withdraw approval?" : "Remove this offer?"}
          close={() => setAsking(undefined)}
        >
          <p>
            {"hotel" in asking
              ? label(asking.hotel) +
                "’s offers will be hidden from visitors until you approve it again."
              : asking.offer.room +
                " at " +
                asking.offer.name +
                " will be removed for good. This can’t be undone."}
          </p>
          <div className="ha-choices">
            <button type="button" onClick={() => setAsking(undefined)}>
              Cancel
            </button>
            <button
              type="button"
              className="danger"
              onClick={() =>
                "hotel" in asking ? approve(asking.hotel, false) : remove(asking.offer)
              }
            >
              {"hotel" in asking ? "Withdraw approval" : "Remove offer"}
            </button>
          </div>
        </Dialog>
      )}
    </section>
  );
}
