import SiteHeader from "../site-header";
import SiteFooter from "../site-footer";
import { cache } from "react";
import { pageMeta } from "../seo";
import { GoogleAnalytics } from "../google";
import { allowed, settings, session } from "../gate";
import ComingSoon from "../coming-soon";
import Converter from "./converter";
export const dynamic = "force-dynamic";
const getSite = cache(settings);
export async function generateMetadata() {
  return pageMeta(await getSite(), "/currency-converter");
}
export default async function Currency({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const s = await getSite();
  if (!(await allowed(s)))
    return (
      <ComingSoon
        destination="currency-converter"
        screen={s?.screen}
        snowfall={s?.snowfall}
        error={s ? (await searchParams).error : "offline"}
      />
    );
  const owner = (await session("hotel")) || (await session("super"));
  return (
    <>
      <SiteHeader preview={!!s?.locked} />
      <Converter />
      {!owner && <GoogleAnalytics title="Currency converter" />}
      <SiteFooter />
    </>
  );
}
