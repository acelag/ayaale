import AyaaleLogo from "./ayaale-logo";
import "./journey-loader.css";

export default function JourneyLoader({ label = "Loading Ayaale" }: { label?: string }) {
  return (
    <div className="journey-loader" role="status" aria-live="polite">
      <span className="sr-only">{label}</span>
      <div className="loader-mark" aria-hidden="true">
        <AyaaleLogo compact />
      </div>
      <div className="loader-name" aria-hidden="true">
        <AyaaleLogo />
      </div>
    </div>
  );
}
