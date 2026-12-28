import "./journey-loader.css";

/** The "a." from the Ayaale icon with a line sweeping around it, above the full name. */
export default function JourneyLoader({ label = "Loading Ayaale" }: { label?: string }) {
  return (
    <div className="journey-loader" role="status" aria-live="polite">
      <span className="sr-only">{label}</span>
      <svg className="loader-mark" viewBox="0 0 96 96" fill="none" aria-hidden="true">
        <circle className="loader-ring" cx="40" cy="49" r="20" />
        <circle className="loader-sweep" cx="40" cy="49" r="20" pathLength="100" />
        <path className="loader-stem" d="M60 29v40" />
        <circle className="loader-dot" cx="77" cy="68" r="6.5" />
      </svg>
      <div className="loader-name" aria-hidden="true">
        {Array.from("ayaale.", (letter, i) => (
          <span key={i} style={{ animationDelay: i * 0.09 + "s" }}>
            {letter}
          </span>
        ))}
      </div>
    </div>
  );
}
