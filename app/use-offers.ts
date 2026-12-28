import { useEffect, useState } from "react";
import { automatic } from "./banners";
import type { Hotel } from "./card";
export function useOffers(manage = false, homepage = false) {
  const [banners, setBanners] = useState(automatic);
  const [hotels, setHotels] = useState<Hotel[]>();
  const [now, setNow] = useState(0);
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
  }, [manage, homepage]);
  return { banners, hotels, setHotels, now, error };
}
