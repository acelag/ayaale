import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { settings, allowed } from "../gate";
import { pageMeta, routes, privateMeta } from "../seo";
const getSite = cache(settings);
export async function generateMetadata() {
  const path = (await headers()).get("x-ayaale-path");
  return path && routes.includes(path) ? pageMeta(await getSite(), path) : privateMeta;
}
export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  if (!(await allowed(await getSite()))) redirect("/");
  return children;
}
