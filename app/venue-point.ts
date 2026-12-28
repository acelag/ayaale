import { inBounds } from "./map/place";

export function venuePoint(value: unknown): [number, number] | undefined {
  if (typeof value !== "string" || !/^\s*\d{1,2}(?:\.\d+)?\s*,\s*\d{1,2}(?:\.\d+)?\s*$/.test(value))
    return;
  const [lat, lng] = value.split(",").map(Number);
  if (inBounds(lat, lng)) return [lat, lng];
}
