import type { MetadataRoute } from "next";
import { settings } from "./gate";
import { read } from "./api/offers/store";
import { offerPath } from "./card";
export const dynamic = "force-dynamic";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = "https://ayaale.com";
  const home = { url: base + "/" };
  const site = await settings();
  if (!site || site.locked) return [home];
  const now = Date.now();
  const offers = (await read()).filter((h) => h.expires > now);
  return [home, ...offers.map((h) => ({ url: base + offerPath(h) }))];
}
