import type { Hotel } from "./card";
import { published } from "./offer-status";

export type Slide = {
  id: string;
  enabled: boolean;
  headline: string;
  accent: string;
  description: string;
  start: string;
  end: string;
};
export const bannerStyles = ["scene", "carousel"] as const;
export type BannerStyle = (typeof bannerStyles)[number];
/** Settings saved before the beach scene existed have no style. */
export type Banners = { seconds: number; slides: Slide[]; style?: BannerStyle };
export const bannerStyle = (b: Banners): BannerStyle => b.style ?? "scene";
export const automatic: Banners = { seconds: 6.5, slides: [] };
export const maxSlides = 8;
function date(value: unknown) {
  return (
    value === "" ||
    (typeof value === "string" &&
      /^\d{4}-\d\d-\d\d$/.test(value) &&
      Number.isFinite(Date.parse(value)) &&
      new Date(value).toISOString().startsWith(value))
  );
}
export function validBanners(value: unknown): value is Banners {
  const b = value as Banners;
  return (
    !!b &&
    (b.style === undefined || bannerStyles.includes(b.style)) &&
    typeof b.seconds === "number" &&
    b.seconds >= 3 &&
    b.seconds <= 30 &&
    Array.isArray(b.slides) &&
    b.slides.length <= maxSlides &&
    b.slides.every(
      (s) =>
        s &&
        typeof s.id === "string" &&
        /^[\w-]{1,80}$/.test(s.id) &&
        typeof s.enabled === "boolean" &&
        typeof s.headline === "string" &&
        s.headline.length <= 48 &&
        typeof s.accent === "string" &&
        s.accent.length <= 36 &&
        typeof s.description === "string" &&
        s.description.length <= 200 &&
        date(s.start) &&
        date(s.end) &&
        (!s.start || !s.end || s.start <= s.end),
    ) &&
    new Set(b.slides.map((s) => s.id)).size === b.slides.length
  );
}
export function slideStatus(s: Slide, now: number) {
  if (!s.enabled) return "Off";
  if (s.start && now < Date.parse(s.start + "T00:00:00+05:30")) return "Scheduled";
  if (s.end && now >= Date.parse(s.end + "T00:00:00+05:30") + 86400000) return "Ended";
  return "Live";
}
export function featuredOffers(offers: Hotel[], config: Banners, now: number) {
  const active = offers.filter((h) => published(h, now));
  const byId = new Map(active.map((h) => [h.id, h]));
  const selected = config.slides.flatMap((s) => {
    const h = byId.get(s.id);
    return h && slideStatus(s, now) === "Live" ? [h] : [];
  });
  if (selected.length) return selected;
  const other = active.filter((h) => !config.slides.some((s) => s.id === h.id));
  return ["Stays", "Dining", "Day Outs"].flatMap((kind) =>
    other.filter((h) => (h.kind ?? "Stays") === kind).slice(0, 2),
  );
}
