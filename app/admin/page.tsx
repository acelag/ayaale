import { session } from "../gate";
import Login from "../login";
import Editor from "./editor";
import Link from "next/link";
export const dynamic = "force-dynamic";
export default async function Admin({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; message?: string }>;
}) {
  const { error } = await searchParams;
  if (!(await session("hotel")))
    return (
      <main className="launch admin-login">
        <Link className="wordmark" href="/">
          ayaale.
        </Link>
        <h1>Hotel Admin sign in</h1>
        <p>Manage your offers and guest contact details.</p>
        <Link className="publish inline-flex justify-center" href="/account?role=hotel">
          Sign in or register with email or Google
        </Link>
        <details open={!!error} className="my-5">
          <summary className="cursor-pointer text-sm font-semibold">
            Original hotel password login
          </summary>
          <Login role="hotel" error={error} />
        </details>
        <Link className="back-home" href="/">
          ← Back to Ayaale
        </Link>
      </main>
    );
  return <Editor />;
}
