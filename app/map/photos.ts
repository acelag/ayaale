import type { Place } from "./place";

/** Photos that come with the site, for places without one of their own. */
export const starterPhotos = new Map([
  ["sigiriya-sigiriya-rock-fortress", "/sigiriya.webp"],
  ["ella-nine-arch-bridge", "/map/ella-nine-arch-bridge.webp"],
  ["galle-galle-fort-lighthouse", "/map/galle-galle-fort-lighthouse.webp"],
  ["kandy-temple-of-the-sacred-tooth-relic", "/map/kandy-temple-of-the-sacred-tooth-relic.webp"],
  ["galle-unawatuna-beach", "/map/galle-unawatuna-beach.webp"],
  ["ella-ravana-falls-roadside-view", "/map/ella-ravana-falls-roadside-view.webp"],
  ["nuwara-eliya-gregory-lake", "/map/nuwara-eliya-gregory-lake.webp"],
  ["colombo-galle-face-green", "/map/colombo-galle-face-green.webp"],
  ["colombo-pettah-market", "/map/colombo-pettah-market.webp"],
  ["dambulla-dambulla-cave-temple", "/map/dambulla-dambulla-cave-temple.webp"],
  ["anuradhapura-ruwanwelisaya", "/map/anuradhapura-ruwanwelisaya.webp"],
  ["kandy-peradeniya-botanical-gardens", "/map/kandy-peradeniya-botanical-gardens.webp"],
  ["kegalle-pinnawala-open-zoo", "/map/kegalle-pinnawala-open-zoo.webp"],
  ["ella-little-adam-s-peak", "/map/ella-little-adam-s-peak.webp"],
]);
/** Photos added in Super Admin are served through the preview gate. */
export const placePhoto = (p: Pick<Place, "id" | "photo" | "revision">) =>
  p.photo
    ? "/api/places?photo=" + encodeURIComponent(p.id) + "&v=" + p.revision
    : starterPhotos.get(p.id);
