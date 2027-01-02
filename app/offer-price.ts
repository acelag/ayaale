/**
 * The whole percentage off that an exact offer price gives. It is rounded down, so guests are
 * never promised more than they get.
 */
export const percentOff = (rate: number, deal: number) =>
  rate > 0 && deal > 0 && deal < rate ? Math.floor(((rate - deal) * 100) / rate) : 0;
/** The highest whole price that still gives at least this percentage off. */
export const dealFor = (rate: number, percent: number) =>
  Math.floor((rate * (100 - percent)) / 100);
/** An exact offer price, nothing when there is none, or null if it can't be right. */
export function cleanDeal(rate: number, deal: unknown): number | undefined | null {
  if (deal === undefined || deal === null) return undefined;
  return typeof deal === "number" && Number.isInteger(deal) && percentOff(rate, deal) >= 1
    ? deal
    : null;
}
