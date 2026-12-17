import SiteHeader from "./site-header";
import { pageMeta } from "./seo";
import type { Metadata } from "next";
import { cache } from "react";
import SiteFooter from "./site-footer";
import { GoogleAnalytics } from "./google";
import Snowfall from "./snowfall";
import Grid from "./grid";
import { allowed, settings, session } from "./gate";
import Login from "./login";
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
  if (await allowed(s))
    return (
      <>
        {s?.snowfall && <Snowfall />}
        <SiteIdentity />
        <SiteHeader preview={s?.locked ?? true} />
        <Grid onlySaved={saved} key={saved ? "saved" : "offers"} />
        {!owner && <GoogleAnalytics title="Home" />}
        <SiteFooter />
      </>
    );
  return (
    <>
      <SiteIdentity />
      <main className="launch">
        {s?.snowfall && <Snowfall />}
        <div className="wordmark">ayaale.</div>
        <div className="eyebrow">Something good is on its way</div>
        <h1>
          A little more to
          <br />
          look forward to.
        </h1>
        <p>
          From a beach stay in Hikkaduwa to lunch in the hills, discover hotel offers, dining deals
          and day outs across Sri Lanka with Ayaale.
        </p>
        <strong>Coming soon</strong>
        <small>Stays · Dining · Day Outs</small>
        <div data-nosnippet="">
          <Login error={s ? (await searchParams).error : "offline"} />
        </div>
      </main>
      <SiteFooter compact />
    </>
  );
}
