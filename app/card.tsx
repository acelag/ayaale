import HotelLogo from "./hotel-logo";
import AboutPrice from "./about-price";
import CallLink from "./call-link";
import { openedFromList } from "./last-list";
import MealBadge, { mealType, stayPlan } from "./meal-badge";
import { track } from "./metrics";
import Link from "next/link";
import { type Contact, normalize } from "./contact";
import { soldLabel, unitOf, type Sold } from "./offer-sold";
export const kinds = ["Stays", "Dining", "Day Outs"] as const;
export const unit = (h: Hotel) => unitOf(h);
export type Hotel = {
  logo?: string;
  terms?: import("./offer-terms").Terms;
  sample?: boolean;
  /** Made by a tester. Hidden once the site opens. */
  test?: boolean;
  sold?: Sold;
  views?: number;
  /** Which saved version this is. Only in a hotel's own list. */
  version?: string;
  kind?: (typeof kinds)[number];
  contact?: Contact;
  id: string;
  name: string;
  city: string;
  district?: string;
  coordinates?: string;
  category: string;
  room: string;
  meal: string;
  rate: number;
  /** What guests pay, when it was typed in. The discount is worked out from it. */
  deal?: number;
  discount: number;
  enabled?: boolean;
  starts?: number;
  expires: number;
  image: string;
};
export const price = (h: Hotel) => h.deal ?? Math.round(h.rate * (100 - h.discount)) / 100;
const paths = {
  call: "M5 3h4l2 5-3 2a15 15 0 0 0 6 6l2-3 5 2v4q0 2-3 2A18 18 0 0 1 3 6q0-3 2-3Z",
  chat: "M4 16a9 9 0 1 1 4 4l-5 1Z M8 8l2 3-1 1 3 3 1-1 3 2",

  heart:
    "M20.8 4.8a5.5 5.5 0 0 0-7.8 0l-1 1-1-1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.4a5.5 5.5 0 0 0 0-7.8Z",
  pin: "M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0 M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  calendar:
    "M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM7 3v4m10-4v4M3 10h18",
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
const expiryDate = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Colombo",
});

/** The end date is the last date an offer can be used, so for stays it is the last night. */
export function validity(expires: number, now: number, kind: Hotel["kind"] = "Stays") {
  if (expires <= now) return "Expired";
  return (kind === "Stays" ? "Stay by " : "Valid until ") + expiryDate.format(expires);
}
export const money = (value: number) => value.toLocaleString("en-US");
export const offerPath = (h: Hotel) => "/offers/" + encodeURIComponent(h.id);
function CardHotel({ hotel }: { hotel: Hotel }) {
  const initials = hotel.name
    .trim()
    .split(/\s+/)
    .filter((word) => !/^(the|&)$/i.test(word))
    .slice(0, 2)
    .map((word) => Array.from(word)[0])
    .join("")
    .toUpperCase();
  return (
    <span className="deal-hotel">
      {hotel.logo ? (
        <HotelLogo logo={hotel.logo} size={42} />
      ) : (
        <span className="deal-monogram" aria-hidden="true">
          {initials || "•"}
        </span>
      )}
      <span>{hotel.name}</span>
    </span>
  );
}

export function Card({
  h,
  now,
  liked,
  toggle,
  details,
  later,
}: {
  h: Hotel;
  now: number;
  liked?: boolean;
  toggle?: () => void;
  details?: boolean;
  /** Hidden on phones until the visitor asks for more offers. */
  later?: boolean;
}) {
  const badge = mealType(h)?.label.toLowerCase();
  const description = stayPlan(h)
    ? h.room
    : [h.room, h.meal].filter((value) => value && value.trim().toLowerCase() !== badge).join(" · ");
  return (
    <article className={later ? "deal deal-later" : "deal"}>
      <div
        className="photo"
        style={{
          backgroundImage:
            (h.image ? "url(" + JSON.stringify(h.image) + "), " : "") +
            "linear-gradient(155deg,#80c6bc,#18495b)",
        }}
      >
        <MealBadge offer={h} white />
        <b>
          {h.discount}% <span>OFF</span>
        </b>
        {details && (
          <Link
            prefetch={false}
            href={offerPath(h)}
            onNavigate={() => openedFromList(h.id)}
            aria-label={"View " + h.name}
            className="absolute inset-0"
          />
        )}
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
      </div>
      <div className="info">
        <div className="deal-meta">
          <span className="offer-kind">{h.kind ?? "Stays"}</span>
          <span aria-hidden="true">·</span>
          <span className="deal-city">
            <Icon kind="pin" />
            {h.city}
          </span>
          {(h.sample || h.test) && (
            <span className="deal-sample">{h.sample ? "Sample" : "Test"}</span>
          )}
        </div>
        <h2>
          {details ? (
            <Link prefetch={false} href={offerPath(h)} onNavigate={() => openedFromList(h.id)}>
              <CardHotel hotel={h} />
            </Link>
          ) : (
            <CardHotel hotel={h} />
          )}
        </h2>
        <small>{description}</small>
        {h.sold && <small className="deal-sold">{soldLabel(h)}</small>}
        <div className="deal-price">
          <strong>
            <span>LKR</span> {money(price(h))}
          </strong>{" "}
          / {unit(h)}
          {details && <AboutPrice lkr={price(h)} />}
        </div>
        <div className="comparison">
          <del>LKR {money(h.rate)}</del>
          <b>Save LKR {money(Math.round((h.rate - price(h)) * 100) / 100)}</b>
        </div>
        <footer>
          {/* Older browsers may shorten the month differently from the server. */}
          <span
            suppressHydrationWarning
            className={h.expires && h.expires - now <= 86400000 ? "timer urgent" : "timer"}
          >
            <Icon kind="calendar" />
            {h.expires ? validity(h.expires, now, h.kind) : "Set end date"}
          </span>
        </footer>
        <Contacts h={h} preview={!details} />
      </div>
    </article>
  );
}

export function Contacts({ h, preview = false }: { h: Hotel; preview?: boolean }) {
  // Nobody runs a sample venue, so there is nobody to call.
  if (h.sample) return <p className="contacts-sample">Sample offer · Can’t be booked</p>;
  if (h.test && !h.contact) return <p className="contacts-sample">Test offer · No number added</p>;
  const c = h.contact;
  const phone = normalize(c?.phone),
    wa = normalize(c?.whatsapp);
  const text = encodeURIComponent(
    "Hello " +
      h.name +
      ", is your " +
      h.discount +
      "% off offer for " +
      h.room +
      " at LKR " +
      money(price(h)) +
      " per " +
      unit(h) +
      " still available?",
  );
  const format = (n: string) =>
    n ? n.replace(/^\+94(\d{2})(\d{3})(\d{4})$/, "+94 $1 $2 $3") : "Add number";
  return (
    <div className="contacts">
      {c?.method !== "whatsapp" && (
        <CallLink
          key={phone}
          phone={preview ? "" : phone}
          number={format(phone)}
          logo={h.logo}
          name={h.name}
          id={h.id}
        >
          <Icon kind="call" />
          <span>
            Call <b>{c ? format(phone) : "Sample only"}</b>
          </span>
        </CallLink>
      )}
      {c?.method !== "phone" && (
        <a
          onClick={() => {
            if (!preview && wa) track("WhatsApp", h.id);
          }}
          aria-disabled={preview || !wa}
          href={!preview && wa ? "https://wa.me/" + wa.slice(1) + "?text=" + text : undefined}
          target="_blank"
          rel="noopener noreferrer"
        >
          <Icon kind="chat" />
          <span>
            WhatsApp<b>{c ? format(wa) : "Sample only"}</b>
          </span>
        </a>
      )}
    </div>
  );
}
