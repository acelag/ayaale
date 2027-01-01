import { redirect } from "next/navigation";
import ComingSoon from "../../coming-soon";
import { session, settings } from "../../gate";
import { screenFor } from "../../screens";

export const metadata = {
  title: "Maintenance page preview | Ayaale",
  robots: { index: false, follow: false },
};
/** Shows Super Admin a maintenance page before visitors see it. */
export default async function ScreenPreview({
  searchParams,
}: {
  searchParams: Promise<{ look?: string }>;
}) {
  if (!(await session("super"))) redirect("/super-admin");
  const [{ look }, s] = await Promise.all([searchParams, settings()]);
  return <ComingSoon screen={screenFor(look)} snowfall={s?.snowfall} />;
}
