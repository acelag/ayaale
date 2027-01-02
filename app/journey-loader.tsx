import AyaaleLogo from "./ayaale-logo";
import "./journey-loader.css";

// Coordinates follow the dot in the 2000 × 615 wordmark, scaled to 160px.
const route = "M195.2 110.8 C226 87 200 29 160 41 S111 69 98 47 C81 16 51 31 42 54";

const captions = {
  site: "Loading Ayaale…",
  offers: "Finding offers…",
  map: "Loading the map…",
  trips: "Loading your trips…",
  route: "Loading your route…",
};

export default function JourneyLoader({ context = "site" }: { context?: keyof typeof captions }) {
  const caption = captions[context];
  return (
    <div className="journey-loader" data-context={context} role="status">
      <span className="sr-only">{caption}</span>
      <div className="journey-art" aria-hidden="true">
        <div className="journey-word">
          <AyaaleLogo />
        </div>
        <svg viewBox="0 0 240 148" fill="none">
          <g className="journey-path">
            <path
              d={route}
              stroke="#558b79"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeDasharray="1 6"
            />
            <ellipse cx="42" cy="56" rx="10" ry="3" fill="#105747" opacity=".12" />
          </g>
          <g className="journey-dot" fill="#dd9b34">
            <animateMotion
              path={route}
              dur="3.6s"
              begin="0.3s"
              repeatCount="indefinite"
              keyPoints="0;0;1;1;0;0"
              keyTimes="0;.08;.41;.56;.89;1"
              calcMode="spline"
              keySplines="0 0 1 1;.42 0 .35 1;0 0 1 1;.42 0 .35 1;0 0 1 1"
            />
            <g className="journey-bounce">
              <circle r="4.65" />
              <g className="journey-pin">
                <path d="M0 1 C-2 -3 -11 -9 -11 -16 A11 11 0 1 1 11 -16 C11 -9 2 -3 0 1Z" />
                <circle cy="-16" r="4" fill="#fffdf5" />
              </g>
            </g>
          </g>
        </svg>
        <div className="journey-caption">{caption}</div>
      </div>
    </div>
  );
}
