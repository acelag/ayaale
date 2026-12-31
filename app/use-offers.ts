import { useEffect, useState } from "react";
import { automatic, type Banners } from "./banners";
import type { Hotel } from "./card";
type Loaded = { hotels: Hotel[]; banners: Banners; at: number };
/** Offers sent with the page itself, and when. */
export type First = { offers: Hotel[]; banners: Banners; at: number };
// The offers list as last shown. Coming back to it draws the full page at once, so the
// browser can return to the same place. Only set in the browser, after loading.
const last = new Map<boolean, Loaded>();
/** With `manage`, a hotel account's own offers instead of the ones visitors see. */
export function useOffers(manage = "", homepage = false, remember = false, first?: First) {
  const [shown] = useState<Loaded | undefined>(() => {
    const kept = remember ? last.get(homepage) : undefined;
    return first && !(kept && kept.at > first.at)
      ? { hotels: first.offers, banners: first.banners, at: first.at }
      : kept && { ...kept, at: Date.now() };
  });
  // Offers that just came with the page don't need asking for again yet.
  const [fresh] = useState(
    () => !!first && shown?.at === first.at && Math.abs(Date.now() - first.at) < 30000,
  );
  const [banners, setBanners] = useState(shown?.banners ?? automatic);
  const [hotels, setHotels] = useState<Hotel[] | undefined>(shown?.hotels);
  const [now, setNow] = useState(shown?.at ?? 0);
  const [error, setError] = useState("");
  const [signedOut, setSignedOut] = useState(false);
  const [asked, ask] = useState(0);
  useEffect(() => {
    let active = true;
    async function refresh() {
      try {
        const res = await fetch(
          manage
            ? "/api/offers?manage=1&account=" + encodeURIComponent(manage)
            : homepage
              ? "/api/offers?homepage=1"
              : "/api/offers",
          {
            cache: "no-store",
          },
        );
        // Reloading would lose an offer that is being written, so the hotel is told instead.
        if (res.status === 401 && manage) {
          if (active) setSignedOut(true);
          return;
        }
        if (res.status === 401) {
          window.location.reload();
          return;
        }
        if (!res.ok) throw Error();
        const data = await res.json();
        if (active) {
          setHotels(homepage ? data.offers : data);
          if (homepage) setBanners(data.banners);
          if (remember)
            last.set(homepage, {
              hotels: homepage ? data.offers : data,
              banners: homepage ? data.banners : automatic,
              at: Date.now(),
            });
          setError("");
          setSignedOut(false);
          setNow(Date.now());
        }
      } catch {
        if (active) setError("Could not load offers. Refresh to try again.");
      }
    }
    if (!fresh) void refresh();
    else if (remember && shown) last.set(homepage, shown);
    const id = setInterval(() => setNow(Date.now()), 1000);
    const poll = setInterval(
      () => {
        if (!document.hidden) void refresh();
      },
      manage ? 30000 : 60000,
    );
    window.addEventListener("focus", refresh);
    return () => {
      active = false;
      clearInterval(id);
      clearInterval(poll);
      window.removeEventListener("focus", refresh);
    };
  }, [manage, homepage, remember, fresh, shown, asked]);
  const reload = () => ask((n) => n + 1);
  return { banners, hotels, setHotels, now, error, signedOut, setSignedOut, reload };
}
