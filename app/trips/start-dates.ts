import { shift } from "./model";
export type StartDates = { start: string; days: number };
/** Reads trip dates from a link such as /trips#start=2027-01-15&days=3. */
export function startDates(hash: string): StartDates | undefined {
  const params = new URLSearchParams(hash.replace(/^#/, ""));
  const start = params.get("start") ?? "";
  const days = Number(params.get("days"));
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start) || !Number.isInteger(days) || days < 1 || days > 30)
    return;
  // Rejects dates that do not exist, such as 31 February.
  if (!Number.isFinite(Date.parse(start)) || shift(start, 0) !== start) return;
  return { start, days };
}
