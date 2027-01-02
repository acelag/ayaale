export type Contact = { method: "phone" | "whatsapp" | "both"; phone: string; whatsapp: string };
export const initialContact: Contact = { method: "both", phone: "", whatsapp: "" };
/** No number typed for any method that is switched on. */
export const blankContact = ({ method, phone, whatsapp }: Contact) =>
  !(method !== "whatsapp" && String(phone ?? "").trim()) &&
  !(method !== "phone" && String(whatsapp ?? "").trim());
export function normalize(value: unknown) {
  if (typeof value !== "string") return "";
  const digits = value.replace(/[\s()-]/g, "");
  if (/^0[1-9]\d{8}$/.test(digits)) return "+94" + digits.slice(1);
  if (/^\+?94/.test(digits) && !/^\+?94[1-9]\d{8}$/.test(digits)) return "";
  return /^\+?[1-9]\d{7,14}$/.test(digits) ? "+" + digits.replace(/^\+/, "") : "";
}
/** What to fix in each number, for showing beside it. */
export function contactProblems(c: Contact = initialContact): {
  phone?: string;
  whatsapp?: string;
} {
  const check = (used: boolean, number: string, name: string) =>
    !used || normalize(number)
      ? undefined
      : String(number ?? "").trim()
        ? "This number isn’t complete. Use one like 077 123 4567, or start with the country code."
        : `Enter a ${name} number.`;
  return {
    phone: check(c.method !== "whatsapp", c.phone, "phone"),
    whatsapp: check(c.method !== "phone", c.whatsapp, "WhatsApp"),
  };
}
export function cleanContact(c?: Contact): Contact | null {
  if (!c || !["phone", "whatsapp", "both"].includes(c.method)) return null;
  const phone = c.method === "whatsapp" ? "" : normalize(c.phone);
  const whatsapp = c.method === "phone" ? "" : normalize(c.whatsapp);
  if ((c.method !== "whatsapp" && !phone) || (c.method !== "phone" && !whatsapp)) return null;
  return { method: c.method, phone, whatsapp };
}
