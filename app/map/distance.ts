const radians = (degrees: number) => (degrees * Math.PI) / 180;
/** Straight-line distance in kilometres. */
export function distance(a: [number, number], b: [number, number]) {
  const h =
    Math.sin(radians(b[0] - a[0]) / 2) ** 2 +
    Math.cos(radians(a[0])) * Math.cos(radians(b[0])) * Math.sin(radians(b[1] - a[1]) / 2) ** 2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(h)));
}
