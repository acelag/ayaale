import { kinds } from "../card";

/** What the map shows, kept in its address so Back and shared links return to it. */
export const mapModes = ["Offers", ...kinds, "Places"] as const;
export type MapMode = (typeof mapModes)[number];
export type View = { lat: number; lng: number; zoom: number };

export function readMap(params: { get(name: string): string | null }) {
  const mode = mapModes.find((m) => m === params.get("show")) ?? "Offers";
  const pin = (params.get("pin") ?? "").slice(0, 200);
  const at = /^(\d{1,2}\.?\d*),(\d{1,3}\.?\d*),(\d{1,2})$/.exec(params.get("at") ?? "");
  const [lat, lng, zoom] = at ? at.slice(1).map(Number) : [];
  // Sri Lanka and the sea around it. Anything else opens the usual view.
  const near = at && lat >= 3 && lat <= 13 && lng >= 75 && lng <= 87 && zoom >= 6 && zoom <= 18;
  return { mode, pin, view: near ? { lat, lng, zoom } : undefined };
}
export function mapAddress(mode: MapMode, pin: string, view?: View) {
  const params = new URLSearchParams();
  if (mode !== "Offers") params.set("show", mode);
  if (pin) params.set("pin", pin);
  if (view)
    params.set("at", [view.lat.toFixed(4), view.lng.toFixed(4), Math.round(view.zoom)].join());
  const search = params.toString().replaceAll("%2C", ",").replaceAll("%2F", "/");
  return "/map" + (search && "?" + search);
}
