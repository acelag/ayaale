import HotelLogo from "../hotel-logo";
import Link from "next/link";
import { useState } from "react";
import AboutPrice from "../about-price";
import { Contacts, offerPath, price, type Hotel } from "../card";
import { track } from "../metrics";
import { quote } from "../offer-terms";
import { amount, display, shift, type Trip, type Item } from "./model";
import type { OpenStay } from "./stay-offers";
import type { LegTimes } from "./roads";
import { hiddenKey, matches, planned, saveMatch, savedWarning } from "./matches";
import "./offer-list.css";

export function SavedOffer({
  trip,
  item,
  offers,
  now,
}: {
  trip: Trip;
  item: Item;
  offers?: Hotel[];
  now: number;
}) {
  if (!item.offerId) return null;
  const warning = savedWarning(trip, item, offers, now);
  const offer = offers?.find((h) => h.id === item.offerId);
  return (
    <div className="saved-deal">
      {offer ? (
        <Link href={offerPath(offer)} prefetch={false}>
          View offer ↗
        </Link>
      ) : (
        "Saved offer"
      )}
      {!item.booked && " · Not booked"}
      {warning && <strong role="status">{warning}</strong>}
    </div>
  );
}

export default function OfferList({
  trip,
  day,
  stay,
  offers,
  update,
  now,
  roads,
  onlyStays = false,
}: {
  trip: Trip;
  day: number;
  stay?: OpenStay;
  offers: Hotel[];
  update: (t: Trip) => void;
  now: number;
  roads: LegTimes;
  onlyStays?: boolean;
}) {
  const [preview, select] = useState("");
  const [notice, tell] = useState("");
  const found = matches(trip, day, offers, now, stay, onlyStays, roads);
  const date = shift(trip.start, day);
  const hidden = (trip.dismissedOffers ?? []).filter((k) => k.startsWith(date + "/"));
  if (!found.length && !hidden.length && !onlyStays && !notice) return null;
  const current = planned(trip);
  return (
    <section className="stay-offers" aria-label={"Offers for " + display(date)}>
      <h4>{onlyStays ? "Stays from " + display(date) : "Offers that fit your day"}</h4>
      {notice && <p role="status">{notice}</p>}
      {!found.length && onlyStays && <p>No matching stays for these nights.</p>}
      {!!found.length && (
        <ul>
          {found.map((m) => {
            const h = m.offer;
            const nights = m.stay ? m.stay.until - day : 1;
            const bill = quote(h, trip.people, nights);
            const balance = trip.budget - current - m.delta;
            const expanded = preview === h.id;
            const basis = m.stay
              ? bill.rooms +
                " room" +
                (bill.rooms === 1 ? "" : "s") +
                " × " +
                nights +
                " night" +
                (nights === 1 ? "" : "s")
              : trip.people + " people";
            return (
              <li key={h.id}>
                <div className="match-row">
                  {h.image && (
                    <span
                      className="stay-offer-photo"
                      style={{ backgroundImage: "url(" + JSON.stringify(h.image) + ")" }}
                    />
                  )}
                  <div>
                    <small>
                      {h.kind ?? "Stays"} · {h.city}
                      {h.sample && " · Sample"}
                    </small>
                    <Link href={offerPath(h)} prefetch={false}>
                      <HotelLogo logo={h.logo} size={24} />
                      {h.name}
                    </Link>
                    <small>
                      {m.stay ? basis : m.time + "–" + m.end} ·{" "}
                      {m.extraMinutes
                        ? "~" + m.extraMinutes + " min extra travel"
                        : m.exact
                          ? "On your route"
                          : "Same area"}
                    </small>
                    <b>{amount(m.cost)} group estimate</b>
                  </div>
                </div>
                <div className="match-controls">
                  <button
                    type="button"
                    aria-label={(expanded ? "Hide details for " : "Preview ") + h.name}
                    aria-expanded={expanded}
                    onClick={() => {
                      if (!expanded) track("Trip offer view", h.id);
                      select(expanded ? "" : h.id);
                      tell("");
                    }}
                  >
                    {expanded ? "Hide details" : "Preview"}
                  </button>
                  <button
                    type="button"
                    className="subtle"
                    aria-label={"Dismiss " + h.name}
                    onClick={() => {
                      update({
                        ...trip,
                        dismissedOffers: [
                          ...(trip.dismissedOffers ?? []),
                          hiddenKey(trip, day, h.id),
                        ],
                      });
                      tell("");
                      select("");
                    }}
                  >
                    Dismiss
                  </button>
                </div>
                {expanded && (
                  <div className="match-preview">
                    <strong>
                      {h.room} · {h.meal}
                    </strong>
                    <p>{m.route}</p>
                    <small>
                      {display(date)} ·{" "}
                      {m.stay
                        ? "Check-in " +
                          m.time +
                          " · Check-out " +
                          display(shift(trip.start, m.stay.until)) +
                          " at " +
                          m.end
                        : m.time + "–" + m.end}{" "}
                      · {trip.people} {trip.people === 1 ? "guest" : "guests"}
                    </small>
                    <small>
                      Estimated travel time{!m.exact && " · approximate venue location"}. Travel
                      costs excluded.
                    </small>
                    <p>
                      {amount(price(h))} × {basis}
                      {bill.extra > 0 && " + " + amount(bill.extra) + " per booking"} ={" "}
                      <b>{amount(m.cost)}</b>
                    </p>
                    <AboutPrice lkr={m.cost} />
                    <small>
                      {h.terms?.extra === undefined ? "Extra charges unknown. " : ""}
                      {m.stay && !h.terms?.capacity && "Assumes 2 people per room. "}
                      {!m.stay &&
                        (!h.terms?.opens || !h.terms?.duration) &&
                        "Visit timing estimated. "}
                      {h.terms?.conditions}
                    </small>
                    {(m.replace || m.stay?.item) && (
                      <p>Replaces {m.replace?.title ?? m.stay?.item?.title}.</p>
                    )}
                    <p>
                      Planned total {amount(current)} → <b>{amount(current + m.delta)}</b>
                    </p>
                    {!!trip.budget && (
                      <strong className={balance < 0 ? "over" : ""}>
                        {amount(Math.abs(balance))}
                        {balance < 0 ? " over budget" : " remaining"}
                      </strong>
                    )}
                    <p>
                      Confirm availability and conditions with the hotel. Saving does not book this
                      offer.
                    </p>
                    {h.contact && <Contacts h={h} />}
                    <button
                      type="button"
                      onClick={() => {
                        const fresh = Date.now();
                        if (
                          h.expires <= fresh ||
                          !matches(trip, day, offers, fresh, stay, onlyStays, roads).some(
                            (n) => n.offer.id === h.id && n.time === m.time,
                          )
                        ) {
                          tell("This option changed. Refresh to check availability.");
                          return;
                        }
                        const next = saveMatch(trip, day, m);
                        update(next.trip);
                        track("Trip offer saved", h.id);
                        select("");
                        tell(h.name + " saved to day " + (day + 1) + ". Not booked.");
                      }}
                    >
                      Save to itinerary
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {!!hidden.length && (
        <button
          className="stay-offers-more"
          type="button"
          onClick={() =>
            update({
              ...trip,
              dismissedOffers: trip.dismissedOffers?.filter((k) => !hidden.includes(k)),
            })
          }
        >
          Restore dismissed offers ({hidden.length})
        </button>
      )}
    </section>
  );
}
