"use client";
import Link from "next/link";
import { useState } from "react";
import { money, offerPath, price, unit, validity, type Hotel } from "../card";
import { useOffers } from "../use-offers";
import { rangeLabel, type LongWeekend } from "./long-weekends";
import { shortList, weekendOffers } from "./weekend-offers";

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
            {h.sample ? " · Sample" : ""} · {h.city}
          </small>
          <strong>{h.name}</strong>
          <span>
            <b>LKR {money(price(h))}</b> / {unit(h)} · {h.discount}% off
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
  choose: (start: string) => void;
  today: string;
}) {
  const { hotels, now, error } = useOffers();
  // Remembers which weekend was expanded, so another one starts short again.
  const [expanded, expand] = useState("");
  const live = hotels?.filter((h) => h.expires > now);
  const found = live && weekendOffers(live, chosen, today);
  const shown = expanded === chosen.start ? found : found && shortList(found);
  return (
    <section className="cal-offers" aria-labelledby="weekend-offers">
      <h2 id="weekend-offers">Stays and day outs for {rangeLabel(chosen)}</h2>
      <div className="cal-chips" role="group" aria-label="Choose a long weekend">
        {weekends.map((w) => (
          <button
            type="button"
            key={w.start}
            aria-pressed={w === chosen}
            onClick={() => choose(w.start)}
          >
            {rangeLabel(w, true).slice(0, -5)}
            {live && <span>{weekendOffers(live, w, today).length}</span>}
          </button>
        ))}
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
            <p>No current stay or day out covers this long weekend. New offers will appear here.</p>
            <Link href="/#offers">See current offers</Link>
          </div>
        ) : (
          <p>
            Stays are valid for every night, day outs on at least one day. Check availability with
            the venue.
          </p>
        )}
      </div>
      {!!shown?.length && (
        <ul className="cal-offer-list">
          {shown.map((h) => (
            <Offer key={h.id} h={h} now={now} />
          ))}
        </ul>
      )}
      {!!found && !!shown && found.length > shown.length && (
        <button type="button" onClick={() => expand(chosen.start)}>
          Show all {found.length} offers
        </button>
      )}
    </section>
  );
}
