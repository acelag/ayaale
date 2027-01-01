import type { Metadata } from "next";
import type { Settings } from "./gate";
import { complete } from "./legal/details";

export const base = "https://ayaale.com";
export type SeoConfig = {
  enabled: boolean;
  offers: boolean;
  hidden: string[];
  title: string;
  description: string;
};
export const defaults: SeoConfig = {
  enabled: true,
  offers: true,
  hidden: [],
  title: "",
  description: "",
};
export const builtins = {
  "/": {
    title: "Ayaale | Hotel Offers, Dining & Day Outs in Sri Lanka",
    description:
      "Compare hotel deals, dining offers and day packages across Sri Lanka. Check prices and discounts, contact hotels directly and plan your next trip.",
  },
  "/trips": {
    title: "Travel Itinerary & Trip Planner | Ayaale",
    description:
      "Plan a trip in Sri Lanka with daily routes, places to stay, local activities and an LKR budget tracker.",
  },
  "/map": {
    title: "Interactive Map of Sri Lanka | Ayaale",
    description:
      "Explore beaches, temples, waterfalls and heritage sites across Sri Lanka. Search by town or district and get directions.",
  },
  "/calendar": {
    title: "Sri Lanka Holiday Calendar 2026 & 2027 | Ayaale",
    description:
      "Browse Sri Lankan public, bank and mercantile holidays, including full moon Poya days, to plan your next trip.",
  },
  "/currency-converter": {
    title: "Multi-Currency Converter for Travellers | Ayaale",
    description:
      "Compare one amount in multiple currencies, including USD, LKR, MYR, THB, AUD and VND. Choose currencies and see daily exchange rates for your trip.",
  },
};
/** For the closed home page: nothing here may say what Ayaale offers. */
const closed = {
  title: "Ayaale | Something new is on the horizon",
  description: "Stay close, and you’ll be the first to see it.",
};
const legal = {
  "/privacy": {
    title: "Privacy | Ayaale",
    description:
      "What Ayaale collects when you browse, plan a trip or list your offers, who handles it, and how to see or delete it.",
  },
  "/terms": {
    title: "Terms | Ayaale",
    description:
      "The rules for using Ayaale: how offers and prices work, what the planning tools are for, and what we ask of partners.",
  },
};
export const routes = [
  ...Object.keys(builtins),
  ...(complete ? Object.keys(legal) : []),
  ...(JSON.parse(process.env.AYAALE_PUBLIC_ROUTES || "[]") as string[]),
];
export function copy(path: string, seo: SeoConfig, locked: boolean) {
  if (path === "/" && locked) return closed;
  if (path === "/")
    return {
      title: seo.title || builtins["/"].title,
      description: seo.description || builtins["/"].description,
    };
  if (Object.hasOwn(builtins, path)) return builtins[path as keyof typeof builtins];
  if (Object.hasOwn(legal, path)) return legal[path as keyof typeof legal];
  const name = path
    .split("/")
    .filter(Boolean)
    .slice(-2)
    .map((part) => part.replaceAll("-", " ").replace(/\b[a-z]/g, (c) => c.toUpperCase()))
    .join(" · ");
  return {
    title: name + " | Ayaale",
    description:
      "Explore " +
      name +
      " on Ayaale. Find ideas for your next getaway, compare hotel offers and plan your travels.",
  };
}
export function eligible(site: Settings | null, path: string, offer = false) {
  const seo = site?.seo ?? defaults;
  return (
    !!site &&
    seo.enabled &&
    (path === "/" ||
      (!site.locked && (offer ? seo.offers : routes.includes(path) && !seo.hidden.includes(path))))
  );
}
export const privateMeta: Metadata = {
  title: "Ayaale | Private preview",
  robots: { index: false, follow: false },
};
export function pageMeta(
  site: Settings | null,
  path: string,
  offer?: { title: string; description: string; image: string },
): Metadata {
  if (!site || (site.locked && path !== "/")) return privateMeta;
  const { title, description } = offer ?? copy(path, site.seo ?? defaults, site.locked);
  const url = base + path;
  // An address of its own, as apps keep the picture they first saw at each one.
  const picture = site.locked ? "/share-image/soon" : "/share-image";
  const images = [new URL(offer?.image || picture, base).href];
  const visible = eligible(site, path, !!offer);
  return {
    title,
    description,
    robots: { index: visible, follow: visible },
    alternates: { canonical: url },
    openGraph: { type: "website", siteName: "Ayaale", url, title, description, images },
    twitter: { card: "summary_large_image", title, description, images },
  };
}
