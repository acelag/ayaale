/**
 * Who runs Ayaale, as shown on the privacy and terms pages.
 * Fill in all three. Until then, the live site hides both pages and their links.
 */
export const details = {
  /** The person or registered business, such as "Example Travels (Pvt) Ltd". */
  owner: "",
  /** A public address that someone reads. */
  email: "",
  /** Postal address. */
  address: "",
};
export const updated = "31 December 2026";
export const complete = Object.values(details).every((value) => value.trim());
/** Drafts can always be read on your own computer. */
export const showLegal = complete || process.env.NODE_ENV !== "production";
