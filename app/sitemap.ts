import type { MetadataRoute } from "next";
import { settings } from "./gate";
import { read } from "./api/offers/store";
import { offerPath } from "./card";
import { base, routes, eligible } from "./seo";
export const dynamic = "force-dynamic";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const site = await settings();
  if (!site) throw Error("Site settings unavailable");
  const paths = routes.filter((path) => eligible(site, path));
  if (eligible(site, "/offers", true)) {
    const now = Date.now();
    for (const h of await read())
      if (h.expires > now && /^[a-zA-Z0-9_-]{1,80}$/.test(h.id)) paths.push(offerPath(h));
  }
  return [...new Set(paths)].map((path) => ({ url: base + path }));
}
