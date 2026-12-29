import Login from "./login";
import { Signup } from "./newsletter";
import SoonFrame from "./soon-frame";

/** What visitors see at the home address while the site is private. */
export default function ComingSoon({ snowfall, error }: { snowfall?: boolean; error?: string }) {
  return (
    <SoonFrame
      snowfall={snowfall}
      top={
        <>
          <div className="wordmark">
            ayaale<span>.</span>
          </div>
          {/* Opens by itself after a wrong PIN, so the message is seen. */}
          <details className="soon-pin" data-nosnippet="" open={!!error && error !== "offline"}>
            <summary>Preview PIN</summary>
            <Login error={error} />
          </details>
        </>
      }
    >
      <div>
        <div className="eyebrow">Coming soon</div>
        <h1>Something good is coming to Sri&nbsp;Lanka.</h1>
        <p>We can’t say much yet, but it will be worth the wait.</p>
      </div>
      <Signup
        title="Be the first to hear"
        about="We’ll email you when it’s here, then send our news."
      />
    </SoonFrame>
  );
}
