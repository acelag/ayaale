"use client";
import { useEffect } from "react";
import { forgetPhotos } from "../admin/photo";

/** Clears what the deleted account left in this browser: an unfinished offer and saved ones. */
export default function Forget() {
  useEffect(() => {
    try {
      for (const key of Object.keys(localStorage))
        if (/^ayaale\.(offer|saved)\.[a-f0-9-]{36}/.test(key)) localStorage.removeItem(key);
    } catch {}
    void forgetPhotos();
  }, []);
  return null;
}
