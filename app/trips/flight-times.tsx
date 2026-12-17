import { display, shift, type Item } from "./model";

const airports: Record<string, string> = {
  CMB: "Bandaranaike International",
  SGN: "Tan Son Nhat International",
  DAD: "Da Nang International",
  HAN: "Noi Bai International",
  KUL: "Kuala Lumpur International",
  HKT: "Phuket International",
  BKK: "Suvarnabhumi",
  SIN: "Changi",
  DXB: "Dubai International",
};
export function airportCode(name: string) {
  return (
    name
      .trim()
      .match(/\(([a-z]{3})\)$/i)?.[1]
      .toUpperCase() ?? (/^[a-z]{3}$/i.test(name.trim()) ? name.trim().toUpperCase() : "")
  );
}
export default function FlightTimes({ item, start }: { item: Item; start: string }) {
  return (
    <div className="flight-times">
      {(["from", "to"] as const).map((field) => {
        const takeoff = field === "from";
        const name = item[field];
        const code = airportCode(name);
        return (
          <div key={field}>
            <span>{takeoff ? "Departure" : "Arrival"}</span>
            <b>
              {code && <em>{code}</em>}
              {(takeoff ? item.time : item.end) || "—"}
            </b>
            <div>{name.replace(/\s*\([a-z]{3}\)$/i, "")}</div>
            {airports[code] && <div>{airports[code]} Airport</div>}
            <span>{display(shift(start, takeoff ? item.day : item.until))}</span>
          </div>
        );
      })}
    </div>
  );
}

export function HotelTimes({ item, start }: { item: Item; start: string }) {
  const nights = item.until - item.day;
  return (
    <>
      <p>
        {[item.from, item.to].filter(Boolean).join(" → ")} ·{" "}
        {nights ? nights + (nights === 1 ? " night" : " nights") : "Day stay"}
      </p>
      <div className="flight-times">
        <div>
          <span>Check-in</span>
          <b>{item.time}</b>
          <span>{display(shift(start, item.day))}</span>
        </div>
        <div>
          <span>Check-out</span>
          <b>{item.end || "—"}</b>
          <span>{display(shift(start, item.until))}</span>
        </div>
      </div>
    </>
  );
}
