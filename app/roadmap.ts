export const phases = [
  ["travel", "closing", "regenerate", "move", "votes", "expenses", "offline"],
  ["entrances", "hours", "fees", "sources"],
  ["conditions", "ranking", "prices", "booking"],
  ["trial", "feedback"],
] as const;
export const tasks = phases.flat();
export type Task = (typeof tasks)[number];
export const statuses = ["To do", "In progress", "Completed"] as const;
export type Progress = Partial<Record<Task, (typeof statuses)[number]>>;
export function validProgress(value: unknown): value is Progress {
  return (
    !!value &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    Object.entries(value).every(([key, v]) => tasks.includes(key as Task) && statuses.includes(v))
  );
}
