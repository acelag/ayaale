import type { Hotel } from "../card";
import { contactProblems } from "../contact";
import { percentOff } from "../offer-price";
import { mostGuests, mostNights } from "../offer-sold";
import { isStay, termsError } from "../offer-terms";
import { venuePoint } from "../venue-point";

export type Field =
  | "room"
  | "meal"
  | "photo"
  | "link"
  | "guests"
  | "nights"
  | "rate"
  | "deal"
  | "ends"
  | "name"
  | "district"
  | "city"
  | "pin"
  | "area"
  | "phone"
  | "whatsapp"
  | "terms";
export type Step = 1 | 2 | 3;
export type Problem = { step: Step; field: Field; text: string };

const whole = (n: unknown, most: number) =>
  typeof n === "number" && Number.isInteger(n) && n >= 1 && n <= most;

/** Everything still missing or wrong in an offer, in the order the form asks for it. */
export function offerProblems(
  h: Hotel,
  {
    uploaded,
    linkProblem = "",
    now,
  }: {
    /** Whether a photo was chosen from the device, which needs no link. */
    uploaded: boolean;
    linkProblem?: string;
    now: number;
  },
): Problem[] {
  const found: Problem[] = [];
  const add = (step: Step, field: Field, text: string) => void found.push({ step, field, text });
  const stay = isStay(h);

  if (!h.room.trim())
    add(
      1,
      "room",
      h.sold?.by === "villa"
        ? "Give the villa a name."
        : stay && !h.sold
          ? "Say which room this is."
          : "Give the offer a name.",
    );
  if (!h.meal.trim()) add(1, "meal", "Say what’s included.");
  if (!uploaded && !h.image)
    add(1, "photo", "Add a photo, so guests can see what they’re getting.");
  else if (!uploaded && linkProblem) add(1, "link", linkProblem);

  if (h.sold && !whole(h.sold.guests, mostGuests))
    add(2, "guests", `Enter how many guests, from 1 to ${mostGuests}.`);
  if (stay && h.sold?.by === "package" && !whole(h.sold.nights, mostNights))
    add(2, "nights", `Enter how many nights, from 1 to ${mostNights}.`);
  if (!whole(h.rate, 99999999)) add(2, "rate", "Enter the normal price in whole rupees.");
  if (h.deal !== undefined ? !whole(h.deal, 99999999) : !whole(h.discount, 99))
    add(2, "deal", "Enter the price guests will pay, in whole rupees.");
  else if (h.deal !== undefined && h.rate > 0 && h.deal >= h.rate)
    add(2, "deal", "The offer price has to be lower than the normal price.");
  else if (h.deal !== undefined && h.rate > 0 && percentOff(h.rate, h.deal) < 1)
    add(2, "deal", "Make the offer at least 1% lower than the normal price.");

  if (!h.expires) add(3, "ends", "Choose when the offer ends.");
  else if (h.expires <= (h.starts ?? 0)) add(3, "ends", "The end has to be after the start.");
  else if (h.enabled !== false && h.expires <= now)
    add(3, "ends", "This date has passed. Choose a later one.");
  if (!h.name.trim()) add(3, "name", "Enter your venue’s name.");
  if (!h.district) add(3, "district", "Choose a district.");
  if (!h.city.trim()) add(3, "city", "Choose a town or city.");
  if (h.coordinates?.trim() && !venuePoint(h.coordinates))
    add(3, "pin", "This pin isn’t in Sri Lanka. Pick it on the map, or clear it.");
  if (!h.category) add(3, "area", "Choose the kind of area.");
  const { phone, whatsapp } = contactProblems(h.contact);
  if (phone) add(3, "phone", phone);
  if (whatsapp) add(3, "whatsapp", whatsapp);
  const terms = termsError(h.terms);
  if (terms) add(3, "terms", terms);
  return found;
}
