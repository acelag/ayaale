import AyaaleLogo from "./ayaale-logo";
import Login from "./login";
import { Signup } from "./newsletter";
import NewYear from "./new-year";
import { screenFor } from "./screens";
import SoonFrame from "./soon-frame";

/** Shared preview screen for every private visitor route, in the look picked in Super Admin. */
export default function ComingSoon({
  screen,
  snowfall,
  error,
  destination,
  localNext,
}: {
  screen?: string | null;
  snowfall?: boolean;
  error?: string;
  destination?: string;
  localNext?: string;
}) {
  const pin = (
    // Opens by itself after a wrong PIN, so the message is seen.
    <details className="soon-pin" data-nosnippet="" open={!!error && error !== "offline"}>
      <summary>Preview PIN</summary>
      <Login error={error} destination={destination} returnTo={localNext} />
    </details>
  );
  if (screenFor(screen) === "new-year")
    return <NewYear pin={pin} signup={localNext === undefined} />;
  return (
    <SoonFrame
      snowfall={snowfall}
      top={
        <>
          <div className="wordmark">
            <AyaaleLogo />
          </div>
          {pin}
        </>
      }
    >
      <div>
        <div className="eyebrow">Coming soon</div>
        <h1>Something good is coming to Sri&nbsp;Lanka.</h1>
        <p>We can’t say much yet, but it will be worth the wait.</p>
      </div>
      {localNext === undefined && (
        <Signup
          title="Be the first to hear"
          about="We’ll email you when it’s here, then send our news."
        />
      )}
    </SoonFrame>
  );
}
