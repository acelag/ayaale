import TestLogin from "../test-login";
import { approvedHotels } from "../api/hotels/store";
import { hotelProfile } from "../api/hotel-profile/store";
import { hotelAccount } from "../gate";
import Login from "../login";
import Editor from "./editor";
import Link from "next/link";
import { cookies } from "next/headers";
import { hotelMenu } from "./menu";
export const dynamic = "force-dynamic";
export default async function Admin({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; message?: string }>;
}) {
  const { error } = await searchParams;
  const owner = await hotelAccount();
  if (!owner)
    return (
      <main className="ha-login">
        <Link className="wordmark" href="/">
          ayaale<span aria-hidden="true">.</span>
        </Link>
        <div className="admin-login">
          <h1>Hotel sign in</h1>
          <p>Add offers, see how many guests view them and keep your contact details up to date.</p>
          <TestLogin role="hotel" />
          <Link className="publish inline-flex" href="/account?role=hotel">
            Sign in or register
          </Link>
          <p className="mt-2 text-center text-sm">With your email or Google account</p>
          <details open={!!error}>
            <summary>Use the original hotel password</summary>
            <Login role="hotel" error={error} />
          </details>
        </div>
        <Link className="back-home" href="/">
          ← Back to Ayaale
        </Link>
      </main>
    );
  const [profile, approved, jar] = await Promise.all([
    hotelProfile(owner).catch(() => undefined),
    approvedHotels().catch(() => null),
    cookies(),
  ]);
  return (
    <Editor
      initialProfile={profile}
      waiting={!!approved && !approved.has(owner)}
      smallMenu={jar.get(hotelMenu.name)?.value === "small"}
    />
  );
}
