/**
 * What to call someone, from the name on their sign-in. Empty if there isn't one, such as for
 * people who use an email code.
 */
export function firstName(full: unknown) {
  if (typeof full !== "string") return "";
  const name = full.replace(/\s*\(tester\)$/, "").trim();
  const [first = ""] = name.split(/\s+/);
  // Initials alone, as in "K. A. Perera", aren't what anyone is called.
  const known = first.replaceAll(".", "").length > 2 && !first.includes(".") ? first : name;
  return known.length <= 40 ? known : "";
}
