"use client";
import { useEffect } from "react";

/** Clears an unfinished offer the deleted account left in this browser. */
export default function Forget() {
  useEffect(() => {
    try {
      for (const key of Object.keys(localStorage))
        if (key.startsWith("ayaale.offer.")) localStorage.removeItem(key);
    } catch {}
  }, []);
  return null;
}
