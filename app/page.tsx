import SiteHeader from "./site-header";
import { pageMeta } from "./seo";
import type { Metadata } from "next";
import { cache } from "react";
import SiteFooter from "./site-footer";
import { GoogleAnalytics } from "./google";
import Snowfall from "./snowfall";
import Grid from "./grid";
import { firstOffers } from "./api/offers/homepage";
import { allowed, settings, session } from "./gate";
import ComingSoon from "./coming-soon";
export const dynamic = "force-dynamic";
const siteSettings = cache(settings);
const url = "https://ayaale.com/";
export async function generateMetadata(): Promise<Metadata> {
  return pageMeta(await siteSettings(), "/");
}
function SiteIdentity() {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "WebSite",
          name: "Ayaale",
          alternateName: "ayaale.com",
          url,
        }),
      }}
    />
  );
}
export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; saved?: string }>;
}) {
  const s = await siteSettings();
  const owner = (await session("super")) ? "super" : (await session("hotel")) ? "hotel" : null;
  const saved = (await searchParams).saved === "1";
  if (await allowed(s)) {
    // Saved offers are only known to the browser, so that page still loads them there.
    const first = saved ? undefined : await firstOffers(s);
    return (
      <>
        {s?.snowfall && <Snowfall />}
        <SiteIdentity />
        <SiteHeader preview={s?.locked ?? true} />
        <Grid onlySaved={saved} first={first} key={saved ? "saved" : "offers"} />
        {!owner && <GoogleAnalytics title="Home" />}
        <SiteFooter />
      </>
    );
  }
  return (
    <>
      <SiteIdentity />
      <ComingSoon
        screen={s?.screen}
        snowfall={s?.snowfall}
        error={s ? (await searchParams).error : "offline"}
      />
    </>
  );
}
