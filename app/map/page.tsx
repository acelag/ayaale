import SiteHeader from "../site-header";
import { cache } from "react";
import { pageMeta } from "../seo";
import { GoogleAnalytics } from "../google";
import Link from "next/link";
import { allowed, settings, session } from "../gate";
import Login from "../login";
import { member } from "../account/session";
import Explore from "./explore";
import { places } from "./store";
export const dynamic = "force-dynamic";
const getSite = cache(settings);
export async function generateMetadata() {
  return pageMeta(await getSite(), "/map");
}
export default async function MapPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const s = await getSite();
  if (!(await allowed(s)))
    return (
      <main className="launch">
        <Link className="wordmark" href="/">
          ayaale.
        </Link>
        <div className="eyebrow">Private preview</div>
        <h1>Map</h1>
        <p>Enter your preview PIN to open the map.</p>
        <Login mapPage error={s ? (await searchParams).error : "offline"} />
      </main>
    );
  const data = await places().catch(() => null);
  const user = await member();
  const owner = (await session("hotel")) || (await session("super"));
  return (
    <div className="destination-screen">
      <SiteHeader preview={!!s?.locked} />
      {data ? (
        <Explore
          key={user?.value ?? "guest"}
          account={user?.value}
          items={data.filter((p) => p.published)}
        />
      ) : (
        <main>
          <p role="alert">Map is temporarily unavailable. Please try again later.</p>
        </main>
      )}
      {!owner && <GoogleAnalytics title="Map" />}
    </div>
  );
}
