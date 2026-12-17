import "./journey-loader.css";

export default function JourneyLoader({ label = "Loading Ayaale" }: { label?: string }) {
  return (
    <div className="journey-loader" role="status" aria-live="polite">
      <span className="sr-only">{label}</span>
      <div className="journey-art" aria-hidden="true">
        <svg viewBox="0 0 260 142" width="260" height="142" fill="none">
          <svg width="260" height="109" overflow="hidden">
            <circle className="journey-sun" cx="132" cy="83" r="35" fill="#ffcc73" />
          </svg>
          <g className="journey-clouds" stroke="#bdddd2" strokeWidth="4" strokeLinecap="round">
            <path d="M29 64h31m-20-8h11m139 19h35m-24-8h10" />
          </g>
          <path
            d="M33 79Q89 1 217 53"
            stroke="#79ac9e"
            strokeWidth="1.6"
            strokeDasharray="3 6"
            strokeLinecap="round"
          />
          <g className="journey-plane">
            <path
              fill="#105747"
              d="M-13-1l-4-6h4l6 4h4l-6-12h5L6-3h8c7 0 7 6 0 6H6L-4 15h-5l6-12h-4l-6 4h-4z"
            />
          </g>
          <path d="M23 109Q62 84 85 90T140 100Q167 78 188 85T237 109Z" fill="#8fcbb4" />
          <path d="M23 109Q61 96 94 98T147 106Q183 86 237 109Z" fill="#277c68" />
          <path d="M23 109Q60 94 106 109M152 109Q205 94 237 109" fill="#105747" />
          <g stroke="#14624f" strokeWidth="3" strokeLinecap="round">
            <path d="M24 109h212" />
          </g>
          <g className="journey-waves" stroke="#71baa9" strokeWidth="3" strokeLinecap="round">
            <path d="M58 118h33m12 0h57m14 0h28M86 126h35m15 0h37M116 134h25" />
          </g>
        </svg>
        <div className="journey-name">
          ayaale
          <span />
        </div>
        <div className="journey-track" />
      </div>
    </div>
  );
}
