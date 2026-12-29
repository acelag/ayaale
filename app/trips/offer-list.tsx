import Link from "next/link";
import { useState } from "react";
import AboutPrice from "../about-price";
import { offerPath, validity, type Hotel } from "../card";
import { distanceLabel } from "../map/nearby";
import { amount, display, shift, type Trip } from "./model";
import { city } from "./sri-lanka";
import { stayCost, stayOffers, type OpenStay } from "./stay-offers";
import "./offer-list.css";

/** Hotel offers for nights that have no real hotel yet. */
export default function OfferList({
  trip,
  stay,
  offers,
  choose,
  explain,
}: {
  trip: Trip;
  stay: OpenStay;
  offers: Hotel[];
  choose: (offer: Hotel) => void;
  /** Says so when nothing matches, instead of showing nothing. */
  explain?: boolean;
}) {
  const [all, showAll] = useState(false);
  const found = stayOffers(trip, stay, offers);
  const town = city(stay.area).name;
  const nights = stay.until - stay.day;
  const count = nights + (nights === 1 ? " night" : " nights");
  if (!found.length && !explain) return null;
  return (
    <section className="stay-offers" aria-label={"Hotel offers in " + town}>
      <h4>
        {found.length
          ? "Ayaale offers for " + (nights === 1 ? "this night" : "these nights")
          : town}
      </h4>
      {!stay.item && (
        <p>
          {found.length > 0 && town + " · "}
          {count} from {display(shift(trip.start, stay.day))}
        </p>
      )}
      {!found.length && (
        <p>No Ayaale offers here cover {nights === 1 ? "this night" : "every night"} yet.</p>
      )}
      {found.length > 0 && (
        <ul>
          {(all ? found : found.slice(0, 3)).map((n) => {
            const h = n.offer;
            const cost = stayCost(stay, h);
            return (
              <li key={h.id}>
                <span
                  className="stay-offer-photo"
                  style={
                    h.image
                      ? { backgroundImage: "url(" + JSON.stringify(h.image) + ")" }
                      : undefined
                  }
                />
                <div>
                  <Link href={offerPath(h)} prefetch={false}>
                    {h.name}
                  </Link>
                  <small>
                    {h.city}
                    {h.city.trim() !== town && " · " + distanceLabel(n)}
                    {h.sample && " · Sample"}
                  </small>
                  <span>
                    <b>{amount(cost)}</b> · {count} · {h.discount}% off
                    <AboutPrice lkr={cost} />
                  </span>
                  <small>{validity(h.expires, 0, h.kind)}</small>
                </div>
                <button
                  type="button"
                  aria-label={
                    "Use " + h.name + " for " + (nights === 1 ? "this night" : "these nights")
                  }
                  onClick={() => choose(h)}
                >
                  Use this hotel
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {found.length > 3 && !all && (
        <button type="button" className="stay-offers-more" onClick={() => showAll(true)}>
          Show all {found.length} offers
        </button>
      )}
      {found.length > 0 && (
        <small>
          Prices are for 1 room{trip.people > 2 && ", and you may need more"}. Nothing is booked.
          Contact the hotel to confirm.
        </small>
      )}
    </section>
  );
}
