import { notFound } from "next/navigation";
import ComingSoon from "../coming-soon";
import { localTesting } from "../local-testing";

export default async function TestAccess({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  if (!localTesting) notFound();
  const { next, error } = await searchParams;
  return <ComingSoon localNext={next || "/"} error={error} />;
}
