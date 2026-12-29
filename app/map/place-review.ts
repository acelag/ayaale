import { placeNames, type Place } from "./place";
import checks from "./district-checks.json";
import { distance } from "./distance";

export const todayInSriLanka = () =>
  new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Colombo" });

// NSDI tourist spot pins checked against geoBoundaries gbOpen LKA ADM2 (OSM/Wambacher).
// This is a review hint, since some parks straddle boundaries and islands can fall outside polygons.
export function districtWarning(p: Partial<Place>) {
  if (p.visit?.entrance) return "";
  const result = (checks as Record<string, string>)[p.lat + "," + p.lng];
  if (!result || result === p.district) return "";
  return (
    (result === "Offshore"
      ? "The pin falls outside the district polygons."
      : "The pin falls in " + result + " on the district map.") +
    " Check the visitor entrance and its district before publishing."
  );
}
export function reviewState(p: Place, today: string) {
  const v = p.visit;
  if (v?.review && v.review <= today) return "Review due";
  if (districtWarning(p)) return "Check district";
  if (!v?.entrance) return "Check entrance";
  if (!v.source || !v.checked || !v.review || !p.description.trim() || !p.town.trim())
    return "Incomplete";
  return p.published ? "Verified" : "Ready to publish";
}
export function matchesStatus(p: Place, status: string, today: string) {
  if (!status) return true;
  if (status === "Draft") return !p.published;
  if (status === "Published") return p.published;
  return reviewState(p, today) === status;
}

// Keep Sinhala and Tamil combining marks when comparing identity.
const key = (s: string) =>
  s
    .normalize("NFC")
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]/gu, "");
export function duplicate(p: Place, rows: Place[]) {
  const names = new Set(placeNames(p).map(key).filter(Boolean));
  let close: Place | undefined;
  for (const other of rows) {
    if (other.id === p.id) continue;
    const km = distance([p.lat, p.lng], [other.lat, other.lng]);
    const sameTown = p.district === other.district && key(p.town) === key(other.town);
    if ((sameTown || km <= 1) && placeNames(other).some((n) => names.has(key(n))))
      return { place: other, reason: "Matching name or alias", exact: true };
    if (km <= 0.05) close = other;
  }
  if (close) return { place: close, reason: "Pin within 50 m", exact: false };
}
