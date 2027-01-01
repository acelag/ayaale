import { CatalogueProvider } from "./catalogue-context";
import { buildCatalogue } from "../map/catalogue";
import { places } from "../map/store";
import { KeepInvitation } from "./members";
import SiteHeader from "../site-header";
import SiteFooter from "../site-footer";
import { cache } from "react";
import { pageMeta } from "../seo";
import { GoogleAnalytics } from "../google";
import { allowed, settings, session } from "../gate";
import ComingSoon from "../coming-soon";
import { member } from "../account/session";
import Planner from "./planner";
export const dynamic = "force-dynamic";
const getSite = cache(settings);
export async function generateMetadata() {
  if (await member())
    return { title: "My trips | Ayaale", robots: { index: false, follow: false } };
  return pageMeta(await getSite(), "/trips");
}
export default async function Trips({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const s = await getSite();
  if (!(await allowed(s)))
    return (
      <>
        <KeepInvitation />
        <ComingSoon
          destination="trips"
          screen={s?.screen}
          snowfall={s?.snowfall}
          error={s ? (await searchParams).error : "offline"}
        />
      </>
    );
  const catalogue = await places()
    .then(buildCatalogue)
    .catch(() => null);
  const user = await member();
  const owner = (await session("hotel")) || (await session("super"));
  return (
    <>
      <SiteHeader preview={!!s?.locked} />
      {!catalogue && (
        <p role="status">
          Place suggestions are temporarily unavailable. Your saved trips are still accessible.
        </p>
      )}
      <CatalogueProvider value={catalogue ?? []}>
        <Planner
          isTraveller={user?.role === "traveller"}
          aiEnabled={Boolean(user && process.env.OPENAI_API_KEY)}
          key={user?.value ?? "guest"}
          account={user?.value}
        />
      </CatalogueProvider>{" "}
      {!owner && <GoogleAnalytics title="Trips" />}
      <SiteFooter />
    </>
  );
}
