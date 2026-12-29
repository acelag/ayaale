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
        <h1>See more of Sri&nbsp;Lanka, for less.</h1>
        <p>
          Golden beaches, misty tea hills and ancient cities. Find hotel offers, dining deals and
          day outs across the island, then plan your whole trip in one place.
        </p>
      </div>
      <Signup title="Be the first to hear" about="Get our news and latest offers by email." />
    </SoonFrame>
  );
}
