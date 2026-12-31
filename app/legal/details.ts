/**
 * Who runs Ayaale, as shown on the privacy and terms pages.
 * Until there is a name and an email, the live site hides both pages and their links.
 */
export const details = {
  /** The person or registered business, such as "Example Travels (Pvt) Ltd". */
  owner: "Ayaale",
  /** A public address that someone reads. */
  email: "hello@ayaale.com",
  /** Postal address, without the country. The pages leave it out while it is empty. */
  address: "",
};
export const updated = "1 January 2027";
export const complete = !!details.owner.trim() && !!details.email.trim();
/** Drafts can always be read on your own computer. */
export const showLegal = complete || process.env.NODE_ENV !== "production";
