export const home = "LKR";
/** Units of each currency for one US dollar. */
export type Feed = {
  rates: Record<string, number>;
  time_last_update_unix: number;
  time_next_update_unix?: number;
};
export function valid(data: Feed) {
  return (
    data?.rates?.USD === 1 &&
    Number.isFinite(data.time_last_update_unix) &&
    data.rates[home] > 0 &&
    Object.entries(data.rates).every(
      ([c, v]) => /^[A-Z]{3}$/.test(c) && Number.isFinite(v) && v > 0,
    )
  );
}
/** Whether the service should have newer rates. It updates once a day. */
export const due = (feed: Feed, now: number) =>
  now >= (feed.time_next_update_unix ?? feed.time_last_update_unix + 86400) * 1000;

/** How much one rupee is worth, unless the rates are too old to show beside a price. */
export function perRupee(feed: Feed | undefined, code: string, now: number) {
  if (!feed?.rates[code] || now - feed.time_last_update_unix * 1000 > 7 * 86400000) return;
  return feed.rates[code] / feed.rates[home];
}
/** A rounded price, as the real one depends on the visitor's bank: "USD 50" or "USD 5.28". */
export function about(value: number, code: string) {
  const digits = value >= 10 ? 0 : 2;
  return (
    code +
    " " +
    (value < 0.01
      ? value.toLocaleString("en-US", { maximumSignificantDigits: 2 })
      : value.toLocaleString("en-US", {
          minimumFractionDigits: digits,
          maximumFractionDigits: digits,
        }))
  );
}
