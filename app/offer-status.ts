type Window = { starts?: number; expires: number; enabled?: boolean };
export type Status = "Published" | "Scheduled" | "Paused" | "Expired";
export function offerStatus(h: Window, now: number): Status {
  if (h.expires <= now) return "Expired";
  if (h.enabled === false) return "Paused";
  if (h.starts && h.starts > now) return "Scheduled";
  return "Published";
}
export const published = (h: Window, now: number) => offerStatus(h, now) === "Published";
