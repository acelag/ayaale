import AyaaleLogo from "./ayaale-logo";
import Login from "./login";
import { Signup } from "./newsletter";
import SoonFrame from "./soon-frame";

/** Shared preview screen for every private visitor route. */
export default function ComingSoon({
  snowfall,
  error,
  destination,
  localNext,
}: {
  snowfall?: boolean;
  error?: string;
  destination?: string;
  localNext?: string;
}) {
  return (
    <SoonFrame
      snowfall={snowfall}
      top={
        <>
          <div className="wordmark">
            <AyaaleLogo />
          </div>
          {/* Opens by itself after a wrong PIN, so the message is seen. */}
          <details className="soon-pin" data-nosnippet="" open={!!error && error !== "offline"}>
            <summary>Preview PIN</summary>
            <Login error={error} destination={destination} returnTo={localNext} />
          </details>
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
