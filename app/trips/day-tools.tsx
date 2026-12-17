import { nearby } from "./discovery";
import { type Item, type Trip, display, shift } from "./model";
import { hotelDay } from "./route-points";

export function flexible(i: Item) {
  return (
    !i.locked && !i.booked && i.day === i.until && ["Food", "Activity", "Other"].includes(i.type)
  );
}
type Context = { trip: Trip; plans: Item[]; save: (t: Trip) => void };
export function swap({ trip, save }: Context, a: Item, b?: Item) {
  if (!b || a === b || !flexible(a) || !flexible(b) || a.time === b.time) return;
  const slot = (x: Item, y: Item) => ({ ...x, time: y.time, end: y.end });
  save({
    ...trip,
    items: trip.items.map((i) => (i === a ? slot(a, b) : i === b ? slot(b, a) : i)),
  });
}
export function regenerate(trip: Trip, plans: Item[]) {
  const used = [...trip.items];
  const changes = new Map<string, Item>();
  for (const i of plans.filter(flexible)) {
    const choice = nearby({ ...trip, items: used }, [i])?.choices[0];
    if (!choice) continue;
    const next = { ...choice.item, id: i.id, time: i.time, end: i.end };
    used.push(next);
    changes.set(i.id, next);
  }
  return changes;
}
export function DayTools({
  trip,
  plans,
  save,
  day,
  edit,
}: Context & { day: number; edit: (i: Item) => void }) {
  const { start, finish } = hotelDay(trip.items, day);
  function refresh() {
    const changes = regenerate(trip, plans);
    if (!changes.size) {
      alert("No new nearby alternatives for these stops. Booked and locked plans stay unchanged.");
      return;
    }
    const preview = plans
      .filter((i) => changes.has(i.id))
      .map((i) => i.time + " · " + i.title + " → " + changes.get(i.id)?.title)
      .join("\n");
    if (
      confirm(
        "Regenerate day " +
          (day + 1) +
          "?\n\n" +
          preview +
          "\n\nReplaced stops keep their time slots. Costs and notes reset. Check opening hours before travelling.",
      )
    ) {
      save({ ...trip, items: trip.items.map((i) => changes.get(i.id) ?? i) });
    }
  }
  return (
    <div className="day-tools">
      {start && (
        <button onClick={() => edit(start)}>
          {start.until === day ? "Check out " + start.end : "Leave"} · {start.title}
        </button>
      )}
      {finish && <button onClick={() => edit(finish)}>Return · {finish.title}</button>}
      {plans.some(flexible) && <button onClick={refresh}>↻ Regenerate day</button>}
    </div>
  );
}
export function PlanTools(props: Context & { item: Item; edit: (i: Item) => void }) {
  const { trip, plans, item, save, edit } = props;
  const index = plans.indexOf(item);
  const choices = flexible(item) ? nearby(trip, [item])?.choices : [];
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
                  edit({ ...alternative, id: item.id, time: item.time, end: item.end });
                }}
              >
                <option disabled value="">
                  Replace nearby…
                </option>
                {choices.map((c, k) => (
                  <option key={k} value={k}>
                    {c.item.title} · ~{c.distance.toFixed(1)} km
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
