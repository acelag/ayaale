"use client";
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useCatalogue } from "./catalogue-context";
import type { Item, Trip } from "./model";

type PhotoOf = (i: Item) => string | undefined;
const Photos = createContext<PhotoOf>(() => undefined);
/** Finds the photo of the place or offer behind a plan. */
export const usePhotos = () => useContext(Photos);

/** Offers keep their photo on a trip after they end, when they have left the list of offers. */
export function PhotoProvider({ trips, children }: { trips: Trip[]; children: ReactNode }) {
  const catalogue = useCatalogue();
  const [offers, setOffers] = useState<Record<string, string>>({});
  const ids = [
    ...new Set(trips.flatMap((t) => t.items.flatMap((i) => (i.offerId ? [i.offerId] : [])))),
  ]
    .slice(0, 100)
    .sort()
    .join(",");
  useEffect(() => {
    if (!ids) return;
    const c = new AbortController();
    fetch("/api/offers?pictures=" + encodeURIComponent(ids), {
      cache: "no-store",
      signal: c.signal,
    })
      .then((r) => (r.ok ? r.json() : {}))
      .then((found) => {
        if (!c.signal.aborted) setOffers(found);
      })
      // Plans still read well without their photos.
      .catch(() => {});
    return () => c.abort();
  }, [ids]);
  const photoOf = useMemo<PhotoOf>(() => {
    const places = new Map(catalogue.map((s) => [s.id, s.photo]));
    return (i) => (i.offerId && offers[i.offerId]) || (i.spot && places.get(i.spot)) || undefined;
  }, [catalogue, offers]);
  return <Photos.Provider value={photoOf}>{children}</Photos.Provider>;
}

/** A plan's photo, or the sign for its type. */
export function PlanPhoto({ item, children }: { item: Item; children: ReactNode }) {
  const src = usePhotos()(item);
  const [broken, setBroken] = useState<string>();
  return src && src !== broken ? (
    // eslint-disable-next-line @next/next/no-img-element -- Partners' photos can be on any site.
    <img
      className="plan-photo"
      src={src}
      alt=""
      width={64}
      height={64}
      loading="lazy"
      onError={() => setBroken(src)}
    />
  ) : (
    <span className="symbol" aria-hidden>
      {children}
    </span>
  );
}
