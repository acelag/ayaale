"use client";
import HotelLogo from "../hotel-logo";
import { useEffect, useState } from "react";
import { Dialog } from "../admin/parts";
import { Card, money, type Hotel } from "../card";
import type { Profile } from "../hotel-profile";
import "./hotels.css";
type HotelRow = {
  id: string;
  email: string | null;
  name: string;
  logo?: string;
  approved: boolean;
  declined: boolean;
  /** Has asked to be checked. Missing until the database can record it. */
  submitted?: boolean;
  /** Why it was turned down. */
  reason: string;
  /** Removed under Testers instead, together with its login. */
  tester: boolean;
  review?: { profile?: Omit<Profile, "name" | "logo">; offers: Hotel[] };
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
  price: number;
  discount: number;
  phone: string;
  sample: boolean;
  hotel: string;
  status: string;
};
type Data = {
  hotels: HotelRow[];
  offers: OfferRow[];
  /** False until the database can record it. */
  canDecline: boolean;
  /** Whether a partner was told by email that it was approved or declined. */
  emailed?: boolean;
};
const joined = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "Asia/Colombo" });
type Asking = { hotel: HotelRow; remove?: boolean } | { review: HotelRow } | { offer: OfferRow };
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
    if (data)
      onWaiting(
        data.hotels.filter((h) => !h.approved && !h.declined && h.submitted !== false).length,
      );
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
          setNotice(e instanceof Error ? e.message : "Could not load partners. Refresh to retry.");
      });
    return () => c.abort();
  }, []);
  async function send(body: object, done: string | ((value: Data) => string)) {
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
      setNotice(!r.ok ? value.message : typeof done === "string" ? done : done(value));
    } catch {
      setNotice("Could not save the change. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }
  const label = (h: HotelRow) => h.name || h.email || "Unnamed partner";
  function approve(h: HotelRow, approved: boolean) {
    setAsking(undefined);
    void send({ action: "approval", id: h.id, approved }, ({ emailed }) =>
      !approved
        ? label(h) + " is waiting for approval again."
        : label(h) +
          " approved." +
          (emailed === undefined
            ? ""
            : emailed
              ? " We’ve emailed them."
              : " No email was sent, so let them know yourself."),
    );
  }
  function decline(h: HotelRow, declined: boolean, reason = "") {
    setAsking(undefined);
    void send({ action: "decline", id: h.id, declined, reason }, ({ emailed }) =>
      !declined
        ? label(h) + " is waiting for approval again."
        : label(h) +
          " declined." +
          (emailed
            ? " We’ve emailed them your reason."
            : " No email was sent, so let them know yourself."),
    );
  }
  function remove(o: OfferRow) {
    setAsking(undefined);
    void send({ action: "remove-offer", id: o.id }, o.name + " removed.");
  }
  function removeHotel(h: HotelRow) {
    setAsking(undefined);
    void send({ action: "remove-hotel", id: h.id }, label(h) + " removed.");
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
        {h.declined && h.reason && <small>You asked for: {h.reason}</small>}
      </div>
      {h.approved ? (
        <button
          type="button"
          disabled={busy}
          aria-label={"Withdraw approval for " + label(h)}
          onClick={() => setAsking({ hotel: h })}
        >
          Withdraw approval
        </button>
      ) : h.declined ? (
        <button
          type="button"
          disabled={busy}
          aria-label={"Move back to waiting: " + label(h)}
          onClick={() => decline(h, false)}
        >
          Move back to waiting
        </button>
      ) : (
        <button
          type="button"
          className="approve"
          disabled={busy}
          aria-label={"Review " + label(h)}
          onClick={() => setAsking({ review: h })}
        >
          Review
        </button>
      )}
      {!h.tester && (
        <button
          type="button"
          className="danger"
          disabled={busy}
          aria-label={"Remove " + label(h)}
          onClick={() => setAsking({ hotel: h, remove: true })}
        >
          Remove
        </button>
      )}
    </li>
  );
  const open = data?.hotels.filter((h) => !h.approved && !h.declined) ?? [];
  const waiting = open.filter((h) => h.submitted !== false);
  const unsent = open.filter((h) => h.submitted === false);
  const declined = data?.hotels.filter((h) => h.declined) ?? [];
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
      <p role="status">{notice || (data ? "" : "Loading partners…")}</p>
      {data && (
        <>
          <h2>
            Waiting for approval <small>{waiting.length}</small>
          </h2>
          {waiting.length ? (
            <ul className="waiting">{waiting.map(row)}</ul>
          ) : (
            <p className="none">You’re up to date. New partners will appear here.</p>
          )}
          {unsent.length > 0 && (
            <>
              <h2>
                Still setting up <small>{unsent.length}</small>
              </h2>
              <p className="none">They haven’t asked to be checked yet.</p>
              <ul>{unsent.map(row)}</ul>
            </>
          )}
          <h2>
            Approved partners <small>{approved.length}</small>
          </h2>
          {approved.length ? (
            <ul>{approved.map(row)}</ul>
          ) : (
            <p className="none">No approved partners yet.</p>
          )}
          {declined.length > 0 && (
            <>
              <h2>
                Declined <small>{declined.length}</small>
              </h2>
              <ul>{declined.map(row)}</ul>
            </>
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
              placeholder="Search offer, partner or town"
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
                    {o.room} · {o.meal} · LKR {money(o.price)}, {o.discount}% off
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
      {asking && "review" in asking && (
        <Review
          hotel={asking.review}
          name={label(asking.review)}
          close={() => setAsking(undefined)}
          approve={() => approve(asking.review, true)}
          decline={data?.canDecline ? (reason) => decline(asking.review, true, reason) : undefined}
        />
      )}
      {asking && "hotel" in asking && asking.remove && (
        <Dialog title="Remove this partner?" close={() => setAsking(undefined)}>
          <p>
            {label(asking.hotel)}
            {asking.hotel.offers === 1
              ? "’s profile and offer"
              : asking.hotel.offers
                ? "’s profile and all " + asking.hotel.offers + " offers"
                : "’s profile"}{" "}
            will be removed for good. This can’t be undone.
          </p>
          <p>
            {asking.hotel.approved && "To hide it for now, withdraw approval instead. "}
            Their sign-in and any trips they’ve planned stay. If they sign in as a partner again,
            they will have to wait for your approval.
          </p>
          <div className="ha-choices">
            <button type="button" onClick={() => setAsking(undefined)}>
              Cancel
            </button>
            <button type="button" className="danger" onClick={() => removeHotel(asking.hotel)}>
              Remove partner
            </button>
          </div>
        </Dialog>
      )}
      {asking && !("review" in asking) && !("hotel" in asking && asking.remove) && (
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

/** Everything the hotel has filled in, as guests would see it. */
function Review({
  hotel,
  name,
  close,
  approve,
  decline,
}: {
  hotel: HotelRow;
  name: string;
  close: () => void;
  approve: () => void;
  decline?: (reason: string) => void;
}) {
  const [declining, setDeclining] = useState(false);
  const [reason, setReason] = useState("");
  const { profile, offers = [] } = hotel.review ?? {};
  const [now] = useState(Date.now);
  const phones = [
    ...new Set(
      [profile?.contact, ...offers.map((o) => o.contact)]
        .flatMap((c) => [c?.phone, c?.whatsapp])
        .filter(Boolean),
    ),
  ];
  const facts = [
    ["Email", hotel.email],
    ["Town", profile && [profile.city, profile.district].filter(Boolean).join(", ")],
    ["Address", profile?.address],
    ["Facilities", profile?.facilities.join(", ")],
    ["Guest numbers", phones.join(", ")],
  ] as const;
  return (
    <Dialog wide title={name} close={close}>
      <div className="review-hotel">
        {!profile && <p>This partner hasn’t filled in its profile yet.</p>}
        <dl>
          {facts.map(([title, value]) => (
            <div key={title}>
              <dt>{title}</dt>
              <dd>{value || "Not given"}</dd>
            </div>
          ))}
          <div>
            <dt>Map pin</dt>
            <dd>
              {profile?.coordinates ? (
                <a
                  href={
                    "https://www.google.com/maps/search/?api=1&query=" +
                    encodeURIComponent(profile.coordinates)
                  }
                  target="_blank"
                  rel="noreferrer"
                >
                  Open in Google Maps
                </a>
              ) : (
                "Not given"
              )}
            </dd>
          </div>
        </dl>
        <h3>
          {offers.length
            ? "Offers, as guests will see them"
            : "This partner hasn’t added an offer yet."}
        </h3>
        <div className="review-offers">
          {offers.map((o) => (
            <Card key={o.id} h={o} now={now} />
          ))}
        </div>
      </div>
      {declining && decline ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            decline(reason.trim());
          }}
        >
          <label className="decline-reason">
            What do they need to change?
            <textarea
              required
              autoFocus
              rows={3}
              maxLength={500}
              placeholder="e.g. Please add your street address and a photo of the room."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
            <small>The partner sees this, and can send their business for approval again.</small>
          </label>
          <div className="ha-choices">
            <button type="button" onClick={() => setDeclining(false)}>
              Back
            </button>
            <button className="danger" disabled={!reason.trim()}>
              Decline partner
            </button>
          </div>
        </form>
      ) : (
        <div className="ha-choices">
          <button type="button" onClick={close}>
            Close
          </button>
          {decline && (
            <button type="button" className="danger" onClick={() => setDeclining(true)}>
              Decline
            </button>
          )}
          <button type="button" className="approve" onClick={approve}>
            Approve
          </button>
        </div>
      )}
    </Dialog>
  );
}
