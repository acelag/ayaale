"use client";

/** Scrolls without changing the address, which an open trip uses to know which trip to show. */
export default function BackToTop() {
  return (
    <button type="button" className="foot-top" onClick={() => window.scrollTo(0, 0)}>
      Back to top
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M12 20V4M5 11l7-7 7 7" />
      </svg>
    </button>
  );
}
