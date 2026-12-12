export type Hotel = {
  id: string;
  name: string;
  city: string;
  category: string;
  room: string;
  meal: string;
  rate: number;
  discount: number;
  expires: number;
  image: string;
};
export const price = (h: Hotel) => Math.round(h.rate * (100 - h.discount)) / 100;
const paths = {
  heart:
    "M20.8 4.8a5.5 5.5 0 0 0-7.8 0l-1 1-1-1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.4a5.5 5.5 0 0 0 0-7.8Z",
  pin: "M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0 M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  clock: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M12 6v6l4 2",
  arrow: "M4 12h16m-6-6 6 6-6 6",
  sort: "M7 3v18m-4-4 4 4 4-4M17 21V3m-4 4 4-4 4 4",
  close: "M5 5l14 14M5 19 19 5",
};
export function Icon({ kind }: { kind: keyof typeof paths }) {
  return (
    <svg
      aria-hidden="true"
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[kind]} />
    </svg>
  );
}
export function remaining(s: number) {
  if (s <= 0) return "Expired";
  const digits = (n: number) => String(Math.floor(n) % 60).padStart(2, "0");
  return (
    (s >= 86400 ? Math.floor(s / 86400) + "d " : "") +
    (Math.floor(s / 3600) % 24) +
    "h " +
    digits(s / 60) +
    "m " +
    digits(s) +
    "s left"
  );
}
export const money = (value: number) => value.toLocaleString("en-US");
export function Card({
  h,
  now,
  liked,
  toggle,
  details,
}: {
  h: Hotel;
  now: number;
  liked?: boolean;
  toggle?: () => void;
  details?: () => void;
}) {
  return (
    <article>
      <div
        className="photo"
        style={{
          backgroundImage:
            (h.image ? "url(" + JSON.stringify(h.image) + "), " : "") +
            "linear-gradient(155deg,#80c6bc,#18495b)",
        }}
      >
        <b>{h.discount}% OFF</b>
        {toggle && (
          <button
            className="like"
            aria-label={"Save " + h.name}
            aria-pressed={liked}
            onClick={toggle}
          >
            <Icon kind="heart" />
          </button>
        )}
        <span className="timer">
          <Icon kind="clock" />
          {h.expires ? remaining(Math.ceil((h.expires - now) / 1000)) : "Set end date"}
        </span>
      </div>
      <div className="info">
        <small>
          <Icon kind="pin" />
          {h.city}, Sri Lanka
        </small>
        <h2>{h.name}</h2>
        <p>
          {h.room} · {h.meal}
        </p>
        <footer>
          <div>
            <del>LKR {money(h.rate)}</del>
            <div>
              <strong>LKR {money(price(h))}</strong> / night
            </div>
          </div>
          <button className="details" disabled={!details} onClick={details}>
            Details <Icon kind="arrow" />
          </button>
        </footer>
      </div>
    </article>
  );
}
