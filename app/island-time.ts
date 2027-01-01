export type IslandTime = "morning" | "day" | "sunset" | "night";

/** What the sky is doing in Sri Lanka, and how to greet someone there. */
export function islandTime(now: Date): { sky: IslandTime; greeting: string } {
  const hour = Number(
    now.toLocaleTimeString("en-GB", { timeZone: "Asia/Colombo", hour: "2-digit", hour12: false }),
  );
  // The sun rises around six and sets a little after six all year.
  const sky =
    hour < 5 || hour >= 19 ? "night" : hour < 10 ? "morning" : hour < 17 ? "day" : "sunset";
  const part =
    hour >= 5 && hour < 12 ? "morning" : hour >= 12 && hour < 17 ? "afternoon" : "evening";
  return {
    sky,
    greeting: hour < 5 ? "Still up? So are the waves" : "Good " + part + " from Sri Lanka",
  };
}
