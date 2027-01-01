/** Points out a plan's pin on the map. Kept out of React, as the mouse crosses many plans. */
const listeners = new Set<(id: string) => void>();
export const spotlight = {
  show: (id: string) => listeners.forEach((f) => f(id)),
  subscribe(listener: (id: string) => void) {
    listeners.add(listener);
    return () => void listeners.delete(listener);
  },
};

/** Brings the plan behind a pin into view, and marks it for a moment. */
export function showPlan(id: string) {
  const plan = document.querySelector<HTMLElement>(`.plan[data-plan="${CSS.escape(id)}"]`);
  // On the Map tab, and on phones, the plans are not beside the map.
  if (!plan?.offsetParent) return;
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  plan.scrollIntoView({ block: "center", behavior: calm ? "auto" : "smooth" });
  plan.classList.remove("plan-found");
  // Reading the size restarts the highlight when the same pin is pressed again.
  void plan.offsetWidth;
  plan.classList.add("plan-found");
}
