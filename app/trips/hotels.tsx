import { useState } from "react";
import { display, shift, empty, sample, thailand, type Trip } from "./model";
import { locate } from "./route-points";

function nights(cities: string[], days: number) {
  return cities
    .map((city, i) => ({
      city,
      day: Math.ceil((i * days) / cities.length),
      until: Math.min(days - 1, Math.ceil(((i + 1) * days) / cities.length)),
      example: [...sample.items, ...thailand.items].find(
        (x) => x.type === "Stay" && x.from.endsWith(city),
      ),
    }))
    .filter((x) => x.until > x.day);
}

export function addHotels(trip: Trip, cities: string[], data: FormData) {
  for (const { city, day, until, example } of nights(cities, trip.days)) {
    const read = (field: string) => String(data.get(city + field) ?? "").trim();
    const mode = read("mode");
    if (mode !== "booked" && mode !== "example") continue;
    const booked = mode === "booked";
    const from = booked ? read("address") || city : example?.from || city;
    trip.items.push({
      ...empty,
      id: crypto.randomUUID(),
      type: "Stay",
      day,
      until,
      time: read("in"),
      end: read("out"),
      title: booked ? read("name") : "Sample · " + example?.title,
      from,
      booked,
      fromPin: locate(from) ?? locate(city),
      cost: Number(read("cost")),
      notes: booked
        ? "Check the map pin before travelling. Unrecognised addresses use the city centre."
        : "Fictional example. Replace with your hotel.",
    });
  }
}
export function Hotels({ cities, days, start }: { cities: string[]; days: number; start: string }) {
  const [modes, set] = useState<Record<string, string>>({});
  if (!start || days < 2 || days > 14 || cities.length > days) return null;
  return (
    <fieldset className="full hotel-setup">
      <legend>Where will you stay?</legend>
      {nights(cities, days).map(({ city, day, until, example }) => {
        const mode = modes[city] || "later";
        return (
          <div key={city}>
            <label className="full">
              {city} · {until - day} {until - day === 1 ? "night" : "nights"}
              <small>
                {display(shift(start, day))} – {display(shift(start, until))}
              </small>
              <select
                name={city + "mode"}
                value={mode}
                onChange={(e) => set({ ...modes, [city]: e.target.value })}
              >
                <option value="later">Decide later</option>
                <option value="booked">Already booked</option>
                {example && <option value="example">Use fictional sample · {example.title}</option>}
              </select>
            </label>
            {mode === "booked" && (
              <>
                <label className="full">
                  Hotel name
                  <input name={city + "name"} required pattern=".*\S.*" />
                </label>
                <label className="full">
                  Address or coordinates
                  <input name={city + "address"} placeholder={city} />
                </label>
                <small className="full">
                  Unrecognised addresses use the city centre. Adjust your pin on the map.
                </small>
                <label className="full">
                  Total stay cost (LKR)
                  <input
                    name={city + "cost"}
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="Optional"
                  />
                </label>
              </>
            )}
            {mode !== "later" && (
              <>
                <label>
                  Check-in
                  <input type="time" name={city + "in"} required defaultValue="14:00" />
                </label>
                <label>
                  Check-out
                  <input
                    type="time"
                    name={city + "out"}
                    required
                    defaultValue={until === days - 1 ? "11:00" : "08:00"}
                  />
                </label>
              </>
            )}
          </div>
        );
      })}
    </fieldset>
  );
}
