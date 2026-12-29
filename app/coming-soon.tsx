import Login from "./login";
import { Signup } from "./newsletter";
import SiteFooter from "./site-footer";
import Snowfall from "./snowfall";
import TrainScene from "./train-scene";
import "./coming-soon.css";

/** What visitors see at the home address while the site is private. */
export default function ComingSoon({ snowfall, error }: { snowfall?: boolean; error?: string }) {
  return (
    <>
      <main className="soon">
        {snowfall && <Snowfall />}
        <div className="soon-top">
          <div className="wordmark">
            ayaale<span>.</span>
          </div>
          {/* Opens by itself after a wrong PIN, so the message is seen. */}
          <details className="soon-pin" data-nosnippet="" open={!!error && error !== "offline"}>
            <summary>Preview PIN</summary>
            <Login error={error} />
          </details>
        </div>
        <div className="soon-body">
          <div>
            <div className="eyebrow">Coming soon</div>
            <h1>A little more to look forward to.</h1>
            <p>
              From a beach stay in Hikkaduwa to lunch in the hills, discover hotel offers, dining
              deals and day outs across Sri Lanka with Ayaale.
            </p>
          </div>
          <Signup
            title="Be the first to hear"
            about="Get Ayaale news and offers for stays, dining and day outs by email."
          />
        </div>
        <TrainScene />
      </main>
      <SiteFooter compact />
    </>
  );
}
