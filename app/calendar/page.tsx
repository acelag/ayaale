import SiteHeader from "../site-header";
import SiteFooter from "../site-footer";
import { cache } from "react";
import { pageMeta } from "../seo";
import { GoogleAnalytics } from "../google";
import { allowed, settings, session } from "../gate";
import Login from "../login";
import LockedPage from "../locked-page";
import Calendar from "./calendar";
export const dynamic = "force-dynamic";
const getSite = cache(settings);
export async function generateMetadata() {
  return pageMeta(await getSite(), "/calendar");
}
export default async function CalendarPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const s = await getSite();
  if (!(await allowed(s)))
    return (
      <LockedPage
        title="Sri Lanka holiday calendar"
        text="Enter your preview PIN to open the holiday calendar."
        snowfall={s?.snowfall}
      >
        <Login calendar error={s ? (await searchParams).error : "offline"} />
      </LockedPage>
    );
  const owner = (await session("hotel")) || (await session("super"));
  return (
    <>
      <SiteHeader preview={!!s?.locked} />
      <Calendar
        today={new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Colombo" }).format(new Date())}
      />
      {!owner && <GoogleAnalytics title="Sri Lanka holiday calendar" />}
      <SiteFooter />
    </>
  );
}
