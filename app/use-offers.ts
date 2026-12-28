import { useEffect, useState } from "react";
import { automatic, type Banners } from "./banners";
import type { Hotel } from "./card";
type Loaded = { hotels: Hotel[]; banners: Banners };
// The offers list as last shown. Coming back to it draws the full page at once, so the
// browser can return to the same place. Only set in the browser, after loading.
const last = new Map<boolean, Loaded>();
export function useOffers(manage = false, homepage = false, remember = false) {
  const [shown] = useState(() => (remember ? last.get(homepage) : undefined));
  const [banners, setBanners] = useState(shown?.banners ?? automatic);
  const [hotels, setHotels] = useState<Hotel[] | undefined>(shown?.hotels);
  const [now, setNow] = useState(() => (shown ? Date.now() : 0));
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    async function refresh() {
      try {
        const res = await fetch(
          manage ? "/api/offers?manage=1" : homepage ? "/api/offers?homepage=1" : "/api/offers",
          {
            cache: "no-store",
          },
        );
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
            });
          setError("");
          setNow(Date.now());
        }
      } catch {
        if (active) setError("Could not load offers. Refresh to try again.");
      }
    }
    void refresh();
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
  }, [manage, homepage, remember]);
  return { banners, hotels, setHotels, now, error };
}
