"use client";
import { googleEvent } from "./google";
import { useEffect, useRef } from "react";
export type Metric =
  | "Home"
  | "Trips"
  | "Converter"
  | "Offer"
  | "Call"
  | "WhatsApp"
  | "Save"
  | "Share"
  | "Trip offer view"
  | "Trip offer saved"
  | "Booking marked"
  | "Trip created"
  | "Currency selection";
export function track(metric: Metric, id = "") {
  try {
    googleEvent(metric, id);
    let source = "Direct";
    if (document.referrer) {
      const host = new URL(document.referrer).hostname;
      source =
        host === location.hostname
          ? "Internal"
          : /(^|\.)(facebook\.com|instagram\.com|t\.co|linkedin\.com|whatsapp\.com)$/.test(host)
            ? "Social"
            : /(^|\.)(google\.[a-z.]+|bing\.com|duckduckgo\.com)$/.test(host)
              ? "Search"
              : "Referral";
    }
    const device = innerWidth < 768 ? "Small" : innerWidth < 1024 ? "Medium" : "Large";
    void fetch("/api/analytics", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ metric, id, source, device }),
      keepalive: true,
      referrerPolicy: "origin",
    }).catch(() => {});
  } catch {}
}
export function PageView({
  page,
  id = "",
}: {
  page: "Home" | "Trips" | "Converter" | "Offer";
  id?: string;
}) {
  const previous = useRef("");
  useEffect(() => {
    if (previous.current === page + id) return;
    previous.current = page + id;
    track(page, id);
  }, [page, id]);
  return null;
}
