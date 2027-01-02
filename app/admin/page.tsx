import AyaaleLogo from "../ayaale-logo";
import TestLogin from "../test-login";
import { emailsOn } from "../api/hotels/email";
import { declinedHotels, hotelAccounts, hotelReviews, originalHotel } from "../api/hotels/store";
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
          <AyaaleLogo />
        </Link>
        <div className="admin-login">
          <h1>Your business on Ayaale</h1>
          <p>Add offers, see how many guests view them and keep your contact details up to date.</p>
          <TestLogin role="hotel" />
          <Link className="publish inline-flex" href="/account?role=hotel">
            Sign in
          </Link>
          <p className="mt-5 text-center text-sm">New to Ayaale?</p>
          <Link className="ha-register" href="/account?role=hotel&new=1">
            Register your business
          </Link>
          <details open={!!error}>
            <summary>Use the original partner password</summary>
            <Login role="hotel" error={error} />
          </details>
        </div>
        <Link className="back-home" href="/">
          ← Back to Ayaale
        </Link>
      </main>
    );
  const [profile, accounts, declined, reviews, jar] = await Promise.all([
    hotelProfile(owner).catch(() => undefined),
    hotelAccounts().catch(() => null),
    declinedHotels(),
    hotelReviews(),
    cookies(),
  ]);
  const account = accounts?.find((a) => a.id === owner);
  const waiting = !!accounts && owner !== originalHotel && !account?.approved;
  return (
    <Editor
      account={owner}
      initialProfile={profile}
      waiting={waiting}
      declined={waiting && !!declined?.has(owner)}
      review={
        waiting && reviews ? (reviews.get(owner) ?? { submitted: false, reason: "" }) : undefined
      }
      emailed={emailsOn(account?.email) ? account?.email : undefined}
      smallMenu={jar.get(hotelMenu.name)?.value === "small"}
    />
  );
}
