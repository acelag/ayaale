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
const title = "Ayaale | Hotel Offers, Dining & Day Outs in Sri Lanka";
export async function generateMetadata(): Promise<Metadata> {
  const site = await siteSettings();
  const description =
    site && !site.locked
      ? "Compare hotel deals, dining offers and day packages across Sri Lanka. Check prices and discounts, contact hotels directly and plan your next trip."
      : "Coming soon to Sri Lanka. Discover hotel deals, dining offers and day packages with Ayaale, and plan your next getaway in one place.";
  return {
    title,
    description,
    alternates: { canonical: url },
    robots: { index: true, follow: true },
    openGraph: { type: "website", siteName: "Ayaale", title, description, url },
    twitter: { card: "summary", title, description },
  };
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
  searchParams: Promise<{ error?: string }>;
}) {
  const s = await siteSettings();
  const owner = (await session("super")) ? "super" : (await session("hotel")) ? "hotel" : null;
  if (await allowed(s))
    return (
      <>
        {s?.snowfall && <Snowfall />}
        <SiteIdentity />
        <Grid owner={owner} privateView={s?.locked ?? true} />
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
