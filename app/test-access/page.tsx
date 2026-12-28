import { notFound } from "next/navigation";
import Login from "../login";
import { localTesting } from "../local-testing";

export default async function TestAccess({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  if (!localTesting) notFound();
  const { next, error } = await searchParams;
  return (
    <main className="launch">
      <span className="wordmark">ayaale.</span>
      <div className="eyebrow">Local testing</div>
      <h1>Unlock Ayaale</h1>
      <p>Enter your PIN once to access all test sign-ins for 24 hours.</p>
      <Login returnTo={next} error={error} />
    </main>
  );
}
