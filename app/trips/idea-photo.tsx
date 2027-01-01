"use client";
import { useState } from "react";

export function IdeaPhoto({ src }: { src?: string }) {
  const [broken, setBroken] = useState<string>();
  return (
    <span className="idea-photo">
      {src && src !== broken ? (
        // eslint-disable-next-line @next/next/no-img-element -- Partners' photos can be on any site.
        <img src={src} alt="" loading="lazy" onError={() => setBroken(src)} />
      ) : (
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor">
          <path
            d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21Zm0-9a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z"
            strokeWidth="1.5"
          />
        </svg>
      )}
    </span>
  );
}
