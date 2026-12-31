"use client";
import HotelLogo from "../hotel-logo";
import Link from "next/link";
import AboutPrice from "../about-price";
import { useState } from "react";
import { money, offerPath, price, unit, validity, type Hotel } from "../card";
import { offerLine } from "../offer-sold";
import { useOffers } from "../use-offers";
import { breakKey, rangeLabel, type LongWeekend } from "./long-weekends";
import { currentOffers, shortList, weekendOffers } from "./weekend-offers";

function Offer({ h, now }: { h: Hotel; now: number }) {
  return (
    <li>
      <Link href={offerPath(h)} prefetch={false}>
        <span
          className="cal-offer-photo"
          style={h.image ? { backgroundImage: "url(" + JSON.stringify(h.image) + ")" } : undefined}
        />
        <span className="cal-offer-info">
          <small>
            {h.kind ?? "Stays"}
            {h.sample ? " · Sample" : h.test ? " · Test" : ""} · {h.city}
          </small>
          <strong>
            <HotelLogo logo={h.logo} size={24} />
            {h.name}
          </strong>
          <small>{offerLine(h)}</small>
          <span>
            <b>LKR {money(price(h))}</b> / {unit(h)} · {h.discount}% off
            <AboutPrice lkr={price(h)} />
          </span>
          <small>{validity(h.expires, now, h.kind)}</small>
        </span>
      </Link>
    </li>
  );
}
export default function WeekendOffers({
  weekends,
  chosen,
  choose,
  today,
}: {
  weekends: LongWeekend[];
  chosen: LongWeekend;
  choose: (key: string) => void;
  today: string;
}) {
  const { hotels, now, error } = useOffers();
  // Remembers which weekend was expanded, so another one starts short again.
  const [expanded, expand] = useState("");
  const live = hotels?.filter((h) => h.expires > now);
  const found = live && weekendOffers(live, chosen, today);
  const key = breakKey(chosen);
  const shown = expanded === key ? found : found && shortList(found);
  const current = live && !found?.length ? currentOffers(live, now).slice(0, 3) : [];
  return (
    <section className="cal-offers" aria-labelledby="weekend-offers">
      <h2 id="weekend-offers">Stays and day outs for {rangeLabel(chosen)}</h2>
      <div className="cal-chips" role="group" aria-label="Choose a long weekend">
        {weekends.map((w) => {
          const count = live ? weekendOffers(live, w, today).length : 0;
          return (
            <button
              type="button"
              key={breakKey(w)}
              aria-pressed={w === chosen}
              onClick={() => choose(breakKey(w))}
            >
              {rangeLabel(w, true).slice(0, -5)}
              {count > 0 && <span>{count}</span>}
            </button>
          );
        })}
      </div>
      <div aria-live="polite">
        {error && !hotels ? (
          <p>{error}</p>
        ) : !found ? (
          <p>Loading offers…</p>
        ) : !found.length ? (
          <div className="cal-offers-none">
            <p>
              <strong>No offers for these dates yet.</strong>
            </p>
            <p>
              {current.length
                ? "These offers are on now, but don’t cover the dates you chose. New ones will appear here."
                : "New offers will appear here."}
            </p>
          </div>
        ) : (
          <p>
            Stays are valid for every night, day outs on at least one day. Check availability with
            the venue.
          </p>
        )}
      </div>
      {current.length > 0 && (
        <>
          <ul className="cal-offer-list">
            {current.map((h) => (
              <Offer key={h.id} h={h} now={now} />
            ))}
          </ul>
          <Link className="cal-offers-all" href="/#offers">
            See all current offers
          </Link>
        </>
      )}
      {!!shown?.length && (
        <ul className="cal-offer-list">
          {shown.map((h) => (
            <Offer key={h.id} h={h} now={now} />
          ))}
        </ul>
      )}
      {!!found && !!shown && found.length > shown.length && (
        <button type="button" onClick={() => expand(key)}>
          Show all {found.length} offers
        </button>
      )}
    </section>
  );
}
