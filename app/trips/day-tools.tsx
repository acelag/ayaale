import { nearby, changeable } from "./discovery";
import { type Item, type Trip, display, shift } from "./model";

export const flexible = changeable;
type Context = { trip: Trip; plans: Item[]; save: (t: Trip) => void };
export function swap({ trip, save }: Context, a: Item, b?: Item) {
  if (!b || a === b || !flexible(a) || !flexible(b) || a.time === b.time) return;
  const slot = (x: Item, y: Item) => ({ ...x, time: y.time, end: y.end });
  save({
    ...trip,
    items: trip.items.map((i) => (i === a ? slot(a, b) : i === b ? slot(b, a) : i)),
  });
}
import { useCatalogue } from "./catalogue-context";
export function PlanTools(props: Context & { item: Item; edit: (i: Item) => void }) {
  const catalogue = useCatalogue();
  const { trip, plans, item, save, edit } = props;
  const index = plans.indexOf(item);
  const choices = flexible(item) ? nearby(trip, [item], catalogue)?.choices : [];
  return (
    <details className="plan-tools">
      <summary>
        {item.booked ? "Booked · Protected" : item.locked ? "Locked" : "Change plan"}
      </summary>
      <div>
        {!item.booked && (
          <button
            onClick={() =>
              save({
                ...trip,
                items: trip.items.map((i) => (i === item ? { ...i, locked: !i.locked } : i)),
              })
            }
          >
            {item.locked ? "Unlock" : "Lock"}
          </button>
        )}
        {item.booked && <small>Use Edit to change booking details.</small>}
        {flexible(item) && (
          <>
            {[-1, 1].map((d) => {
              const other = plans[index + d];
              return (
                other &&
                flexible(other) &&
                other.time !== item.time && (
                  <button key={d} onClick={() => swap(props, item, other)}>
                    {d < 0 ? "↑ Earlier" : "↓ Later"}
                  </button>
                )
              );
            })}
            <select
              aria-label={"Move " + item.title + " to day"}
              value=""
              onChange={(e) => {
                const day = Number(e.target.value);
                edit({ ...item, day, until: day });
              }}
            >
              <option value="" disabled>
                Move to day…
              </option>
              {Array.from(
                { length: trip.days },
                (_, d) =>
                  d !== item.day && (
                    <option key={d} value={d}>
                      Day {d + 1} · {display(shift(trip.start, d))}
                    </option>
                  ),
              )}
            </select>
            {choices?.length ? (
              <select
                aria-label={"Replace " + item.title}
                value=""
                onChange={(e) => {
                  const alternative = choices[Number(e.target.value)].item;
                  edit({
                    ...alternative,
                    id: item.id,
                    time: item.time,
                    end: alternative.end || item.end,
                  });
                }}
              >
                <option disabled value="">
                  Replace nearby…
                </option>
                {choices.map((c, k) => (
                  <option key={k} value={k}>
                    {c.item.title} · ~{c.distance.toFixed(1)} km straight-line
                  </option>
                ))}
              </select>
            ) : (
              <button onClick={() => edit(item)}>Replace manually</button>
            )}
          </>
        )}
      </div>
    </details>
  );
}
