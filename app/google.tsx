"use client";
import { useEffect, useRef, useState } from "react";
import type { Metric } from "./metrics";
export const measurementId = "G-WLRSN9N39Z";
const preference = "ayaale.ga";
const events: Partial<Record<Metric, string>> = {
  Call: "phone_click",
  WhatsApp: "whatsapp_click",
  Save: "save_offer",
  Share: "share_click",
  "Trip offer view": "trip_offer_view",
  "Trip offer saved": "trip_offer_saved",
  "Booking marked": "trip_booking_marked",
  "Trip created": "create_trip",
  "Currency selection": "change_currency",
};
type Tag = (...args: unknown[]) => void;
let send: Tag | undefined;
export function googleEvent(metric: Metric, id: string) {
  const event = events[metric];
  if (event) send?.("event", event, id ? { offer_id: id } : {});
}

// Keep automatic form and outbound-link measurement away from the site's DOM.
// Only explicitly supplied page information and action names enter this document.
function TagFrame({ title }: { title: string }) {
  const frame = useRef<HTMLIFrameElement>(null);
  useEffect(() => {
    const target = frame.current?.contentWindow as (Window & { dataLayer?: unknown[] }) | null;
    if (!target) return;
    const queue: unknown[] = [];
    target.dataLayer = queue;
    function tag() {
      // Google's tag expects an Arguments object in the data layer.
      // eslint-disable-next-line prefer-rest-params
      queue.push(arguments);
    }
    const gtag: Tag = tag;
    const page = {
      page_title: "Ayaale | " + title,
      page_location: location.origin + location.pathname,
      page_referrer: document.referrer ? new URL(document.referrer).origin : "",
    };
    gtag("js", new Date());
    gtag("config", measurementId, {
      ...page,
      send_page_view: false,
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
    });
    gtag("event", "page_view", page);
    send = gtag;
    const script = target.document.createElement("script");
    script.async = true;
    script.referrerPolicy = "no-referrer";
    script.src = "https://www.googletagmanager.com/gtag/js?id=" + measurementId;
    target.document.head.append(script);
    return () => {
      script.remove();
      if (send === gtag) send = undefined;
    };
  }, [title]);
  return <iframe hidden title="Analytics" ref={frame} referrerPolicy="no-referrer" />;
}
export function GoogleAnalytics({ title }: { title: string }) {
  const [choice, setChoice] = useState<string | null>(null);
  useEffect(() => {
    if (!["ayaale.com", "www.ayaale.com"].includes(location.hostname)) return;
    queueMicrotask(() => {
      try {
        setChoice(localStorage.getItem(preference) || "ask");
      } catch {
        setChoice("ask");
      }
    });
  }, []);
  function choose(value: string) {
    setChoice(value);
    try {
      localStorage.setItem(preference, value);
    } catch {}
  }
  if (!choice) return null;
  return (
    <>
      {choice === "yes" && <TagFrame title={title} />}
      {choice === "ask" ? (
        <section
          aria-label="Analytics cookies"
          className="fixed inset-x-4 bottom-4 z-50 mx-auto max-w-xl rounded-2xl border border-[#d5ded6] bg-white p-5 shadow-lg"
        >
          <strong>Allow Google Analytics cookies?</strong>
          <p className="my-2 text-sm">
            Help us understand which pages and features you use. You can change this choice in
            Analytics settings.
          </p>
          <div className="flex gap-3">
            <button className="details" onClick={() => choose("yes")}>
              Allow
            </button>
            <button className="details" onClick={() => choose("no")}>
              Decline
            </button>
          </div>
        </section>
      ) : (
        <button className="mx-auto my-6 text-xs underline" onClick={() => choose("ask")}>
          Analytics settings
        </button>
      )}
    </>
  );
}
