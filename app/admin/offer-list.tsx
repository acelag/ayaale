"use client";
import HotelLogo from "../hotel-logo";
import { matchesVenue, type Profile } from "../hotel-profile";
import { useState } from "react";
import { money, price, unit, type Hotel } from "../card";
import { offerStatus } from "../offer-status";
import { soldLabel } from "../offer-sold";
import { Glyph } from "./parts";

const labels = { Published: "Live", Scheduled: "Scheduled", Paused: "Paused", Expired: "Ended" };
type Status = keyof typeof labels;
const day = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
  timeZone: "Asia/Colombo",
});
function dates(h: Hotel, status: Status, now: number) {
  if (status === "Expired") return "Ended " + day.format(h.expires);
  if (status === "Scheduled") return "Starts " + day.format(h.starts);
  const days = Math.ceil((h.expires - now) / 86400000);
  return (
    "Ends " +
    day.format(h.expires) +
    (days <= 7 ? (days === 1 ? " · less than a day left" : ` · ${days} days left`) : "")
  );
}
export default function OfferList({
  hotels,
  profile,
  now,
  waiting,
  declined,
  busy,
  onAdd,
  onEdit,
  onCopy,
  onToggle,
  onLink,
  onDelete,
}: {
  hotels: Hotel[];
  profile?: Profile | null;
  now: number;
  waiting: boolean;
  declined: boolean;
  busy: boolean;
  onAdd: () => void;
  onEdit: (h: Hotel) => void;
  onCopy: (h: Hotel) => void;
  onToggle: (h: Hotel) => void;
  onLink: (h: Hotel) => void;
  onDelete: (h: Hotel) => void;
}) {
  // Nothing is live until the hotel is approved.
  const names = waiting
    ? { ...labels, Published: declined ? "Not approved" : "Awaiting approval" }
    : labels;
  const [filter, setFilter] = useState<Status | "">("");
  const [search, setSearch] = useState("");
  const views = hotels.reduce((sum, h) => sum + (h.views ?? 0), 0);
  const count = (s: Status) => hotels.filter((h) => offerStatus(h, now) === s).length;
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = hotels.filter((h) => {
    const text = [h.room, h.name, h.city, h.meal, h.kind ?? "Stays"].join(" ").toLowerCase();
    return (!filter || offerStatus(h, now) === filter) && words.every((w) => text.includes(w));
  });
  if (!hotels.length)
    return (
      <div className="ha-card ha-empty">
        <Glyph kind="offers" size={30} />
        <h2>No offers yet</h2>
        <p>Add a room, meal or day out and guests can call or WhatsApp you about it.</p>
        <button className="ha-main" onClick={onAdd}>
          Add your first offer
        </button>
      </div>
    );
  return (
    <>
      <div className="ha-tools">
        <div className="ha-filters" role="group" aria-label="Filter offers by status">
          <button aria-pressed={!filter} onClick={() => setFilter("")}>
            All <span>{hotels.length}</span>
          </button>
          {(Object.keys(labels) as Status[]).map((s) => (
            <button key={s} aria-pressed={filter === s} onClick={() => setFilter(s)}>
              {names[s]} <span>{count(s)}</span>
            </button>
          ))}
        </div>
        <p
          className="ha-views"
          title="Each time a guest opens an offer counts as one view. Your own views don't count."
        >
          <Glyph kind="eye" />
          <strong>{money(views)}</strong> guest {views === 1 ? "view" : "views"}
        </p>
      </div>
      {hotels.length > 6 && (
        <input
          className="ha-search"
          type="search"
          aria-label="Search your offers"
          placeholder="Search by room, venue or city"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      )}
      {!shown.length && (
        <p className="ha-card ha-none">
          No offers match.{" "}
          <button
            onClick={() => {
              setFilter("");
              setSearch("");
            }}
          >
            Show all offers
          </button>
        </p>
      )}
      <ul className="ha-offers">
        {shown.map((h) => {
          const status = offerStatus(h, now);
          const live = status === "Published";
          const title = h.room + ", " + h.name;
          return (
            <li key={h.id} className="ha-card ha-offer">
              <div className="ha-thumb">
                <Glyph kind="photo" size={26} />
                {/* Covers can come from any address, so they are shown as they are. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={h.image}
                  alt=""
                  loading="lazy"
                  onError={(e) => (e.currentTarget.hidden = true)}
                />
              </div>
              <div className="ha-about">
                <div className="ha-badges">
                  <span className="ha-status" data-status={waiting && live ? "Waiting" : status}>
                    {names[status]}
                  </span>
                  {(h.sample || h.test) && (
                    <span className="ha-made-up">{h.sample ? "Sample" : "Test"}</span>
                  )}
                  <span>{h.kind ?? "Stays"}</span>
                  <span>
                    {money(h.views ?? 0)} {h.views === 1 ? "view" : "views"}
                  </span>
                </div>
                <h2>
                  {h.room} · {h.meal}
                </h2>
                <p>
                  <HotelLogo
                    logo={profile && matchesVenue(profile, h) ? profile.logo : undefined}
                  />
                  {h.name}, {h.city}
                </p>
                <p className="ha-price">
                  <strong>LKR {money(price(h))}</strong> / {unit(h)} <s>LKR {money(h.rate)}</s>
                  <b>{h.discount}% off</b>
                </p>
                {h.sold && <p>{soldLabel(h)}</p>}
                <p>{dates(h, status, now)}</p>
              </div>
              {status !== "Expired" && (
                <button
                  className="ha-switch"
                  type="button"
                  role="switch"
                  aria-label={"Show to guests: " + title}
                  aria-checked={h.enabled !== false}
                  disabled={busy}
                  onClick={() => onToggle(h)}
                >
                  {h.enabled === false ? "Off" : "On"}
                </button>
              )}
              <div className="ha-links">
                <button className="ha-soft" disabled={busy} onClick={() => onEdit(h)}>
                  <Glyph kind="edit" />
                  {status === "Expired" ? "Renew offer" : "Edit"}
                  <span className="sr-only">: {title}</span>
                </button>
                <a href={"/offers/" + h.id} target="_blank" rel="noopener">
                  <Glyph kind="site" />
                  {live && !waiting ? "View" : "Preview"}
                  <span className="sr-only">: {title}, opens in a new tab</span>
                </a>
                <button disabled={busy} onClick={() => onCopy(h)}>
                  <Glyph kind="copy" />
                  Copy
                  <span className="sr-only">: {title}</span>
                </button>
                <button disabled={busy} onClick={() => onLink(h)}>
                  <Glyph kind="link" />
                  <span>
                    Contact<span className="ha-more"> link</span>
                  </span>
                  <span className="sr-only">: {title}</span>
                </button>
                <button disabled={busy} className="ha-delete" onClick={() => onDelete(h)}>
                  <Glyph kind="bin" />
                  Delete
                  <span className="sr-only">: {title}</span>
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}
