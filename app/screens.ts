/** What visitors can be shown while the site is closed. The first is used until one is picked. */
export const screens = [
  { id: "beach", name: "Beach", about: "Coming soon, on the animated bay" },
  { id: "new-year", name: "New Year 2027", about: "A white page that wishes a happy new year" },
] as const;
export type Screen = (typeof screens)[number]["id"];
export const isScreen = (id: unknown): id is Screen => screens.some((s) => s.id === id);
/** The one to show for a saved choice, whatever the database holds. */
export const screenFor = (id: unknown): Screen => (isScreen(id) ? id : "beach");
