"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { amount, type Item, type Trip } from "./model";
import { useCatalogue } from "./catalogue-context";
import { inSriLanka } from "./day-notes";
import { away, close, ideasFor } from "./ideas";
import { cities, city } from "./sri-lanka";
import { whereabouts } from "./where";
import { IdeaPhoto } from "./idea-photo";
import "./ideas.css";

/** Things to do near where the day is spent, each added with one press. */
export default function DayIdeas({
  trip,
  day,
  add,
}: {
  trip: Trip;
  day: number;
  add: (item: Item) => void;
}) {
  const catalogue = useCatalogue();
  const [town, setTown] = useState("");
  const near = useMemo(
    () => whereabouts(trip, day) ?? (town ? city(town) : undefined),
    [trip, day, town],
  );
  const ideas = useMemo(
    () => (near ? ideasFor(trip, day, near, catalogue) : []),
    [trip, day, near, catalogue],
  );
  if (!catalogue.length || !inSriLanka(trip, day)) return null;
  return (
    <section className="day-ideas" aria-label={"Ideas for day " + (day + 1)}>
      {near ? (
        <h4>
          {ideas.length
            ? (ideas.every((i) => i.km! > close) ? "Day trips from " : "Ideas near ") + near.name
            : "Nothing on our list near " + near.name}
        </h4>
      ) : (
        <label>
          <h4>Where will you be on day {day + 1}?</h4>
          <select value={town} onChange={(e) => setTown(e.target.value)}>
            <option value="">Choose a town for ideas</option>
            {[...cities]
              .sort((a, b) => a.name.localeCompare(b.name))
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
          </select>
        </label>
      )}
      {near && !ideas.length && (
        <p>
          Press Add to put in something of your own, or look around the <Link href="/map">map</Link>
          .
        </p>
      )}
      {ideas.length > 0 && (
        <ul>
          {ideas.map((idea) => (
            <li key={idea.key}>
              <IdeaPhoto src={idea.photo} />
              <div>
                <strong>{idea.title}</strong>
                <small>{idea.about}</small>
                <small>{away(idea.km!)}</small>
              </div>
              <button
                type="button"
                aria-label={
                  "Add " + idea.title + " at " + idea.item.time + ", " + amount(idea.item.cost)
                }
                onClick={() => add(idea.item)}
              >
                ＋ Add at {idea.item.time}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
