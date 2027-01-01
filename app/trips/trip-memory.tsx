"use client";
import { useState } from "react";
import { placesOf } from "./home-model";
import { amount, type Trip } from "./model";
import { usePhotos } from "./photos";
import "./ideas.css";

const count = (n: number, one: string, many = one + "s") => n + " " + (n === 1 ? one : many);

/** What a finished trip came to, and a way to go again. */
export default function TripMemory({ trip, again }: { trip: Trip; again: () => void }) {
  const photoOf = usePhotos();
  const [broken, setBroken] = useState<string[]>([]);
  const photos = [...new Set(trip.items.map(photoOf))]
    .filter((src): src is string => !!src && !broken.includes(src))
    .slice(0, 4);
  const places = placesOf(trip);
  const recorded = trip.items.filter((i) => i.spent !== undefined);
  const spent = recorded.reduce((sum, i) => sum + i.spent!, 0);
  const planned = trip.items.reduce((sum, i) => sum + i.cost, 0);
  const plans = trip.items.filter((i) => i.type !== "Stay" && i.type !== "Transport").length;
  return (
    <section className="trip-memory" aria-label="Your trip in short">
      {photos.length > 0 && (
        <div className="memory-photos">
          {photos.map((src) => (
            // eslint-disable-next-line @next/next/no-img-element -- Partners' photos can be on any site.
            <img
              key={src}
              src={src}
              alt=""
              loading="lazy"
              onError={() => setBroken((b) => [...b, src])}
            />
          ))}
        </div>
      )}
      <div>
        <h2>Hope you had a lovely trip!</h2>
        {places.length > 0 && <p>{places.slice(0, 5).join(" → ")}</p>}
        <dl>
          <div>
            <dt>Days</dt>
            <dd>{trip.days}</dd>
          </div>
          <div>
            <dt>{plans === 1 ? "Thing to do" : "Things to do"}</dt>
            <dd>{plans}</dd>
          </div>
          <div>
            <dt>{recorded.length ? "Spent" : "Planned cost"}</dt>
            <dd>{amount(recorded.length ? spent : planned)}</dd>
          </div>
        </dl>
        {recorded.length > 0 && recorded.length < trip.items.length && (
          <small>Spending recorded for {count(recorded.length, "plan")}.</small>
        )}
        <button type="button" className="primary" onClick={again}>
          Plan it again
        </button>
      </div>
    </section>
  );
}
