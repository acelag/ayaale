import { escapeHTML, testInbox } from "../newsletter/provider";
import { isTesterEmail } from "../testers/store";

const site = "https://ayaale.com";
type Email = { subject: string; lines: string[]; button: string; link: string };

export const registeredEmail = (email: string): Email => ({
  subject: "A new partner is waiting for your approval",
  lines: [
    email + " has just registered a business on Ayaale.",
    "They can fill in their profile and offers now. Guests won’t see anything until you approve them.",
  ],
  button: "Review partners",
  link: site + "/super-admin#hotels",
});
export const submittedEmail = (email: string, name: string, offers: number): Email => ({
  subject: (name || "A new partner") + " is ready for you to check",
  lines: [
    `${name || "A new partner"} (${email}) has finished setting up on Ayaale, with ` +
      (offers === 1 ? "1 offer." : offers + " offers."),
    "Guests won’t see anything until you approve them.",
  ],
  button: "Review partners",
  link: site + "/super-admin#hotels",
});
export const declinedEmail = (name: string, reason: string): Email => ({
  subject: "Your business needs a change before we can approve it",
  lines: [
    `Thank you for adding ${name || "your business"} to Ayaale. We can’t approve it yet.`,
    ...(reason ? ["What we need: " + reason] : []),
    "Make the changes in Partner Admin, then send it for approval again.",
    "Any questions? Just reply to this email.",
  ],
  button: "Open Partner Admin",
  link: site + "/admin",
});
export const approvedEmail = (name: string, live: number): Email => ({
  subject: "Your business is approved on Ayaale",
  lines: [
    "Good news! " + (name || "Your business") + " is approved.",
    live
      ? "Guests can now see your " + (live === 1 ? "offer" : live + " offers") + "."
      : "Add your first offer and guests can see it as soon as it starts.",
    "Any questions? Just reply to this email.",
  ],
  button: "Open Partner Admin",
  link: site + "/admin",
});
export const emailHTML = ({ subject, lines, button, link }: Email) =>
  `<div style="max-width:560px;margin:auto;font:16px/1.6 Arial;color:#143c34"><img src="https://ayaale.com/ayaale-logo.png" width="104" height="32" alt="Ayaale" style="display:block" /><h1 style="font-size:24px">${escapeHTML(subject)}</h1>${lines
    .map((line) => `<p>${escapeHTML(line)}</p>`)
    .join(
      "",
    )}<p><a style="display:inline-block;padding:12px 18px;background:#125948;color:white;border-radius:10px;text-decoration:none" href="${link}">${button}</a></p></div>`;

const sender = () => process.env.BREVO_SENDER_EMAIL;
/** Where news of new hotels goes, and where hotels' replies arrive. */
const owner = () => process.env.AYAALE_ALERT_EMAIL || sender();
// Test mode permits only verified plus addresses belonging to the Ayaale mailbox.
const testMode = () => process.env.TRANSACTIONAL_EMAIL_ENABLED === "test";
export const emailsOn = (hotel?: string | null) =>
  !!hotel &&
  !isTesterEmail(hotel) &&
  process.env.NODE_ENV === "production" &&
  (process.env.TRANSACTIONAL_EMAIL_ENABLED === "true" ||
    (testMode() && /^hello\+hoteltest[0-9]{4,16}@ayaale\.com$/.test(hotel))) &&
  !!process.env.BREVO_API_KEY?.trim() &&
  !!sender()?.trim();
/** Whether the email was handed over. A failed email never stops the work it is about. */
async function send(hotel: string, recipient: "owner" | "hotel", email: Email) {
  if (!emailsOn(hotel)) return false;
  const contact = testMode() ? testInbox : owner();
  const to = recipient === "owner" ? contact : hotel;
  if (!to || isTesterEmail(to)) return false;
  try {
    const response = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": process.env.BREVO_API_KEY!, "Content-Type": "application/json" },
      body: JSON.stringify({
        sender: { name: "Ayaale Team", email: sender() },
        replyTo: { email: contact },
        to: [{ email: to }],
        subject: testMode() ? "[Test] " + email.subject : email.subject,
        htmlContent: emailHTML(email),
        textContent: [...email.lines, email.button + ": " + email.link].join("\n\n"),
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) console.error("Hotel email refused", response.status);
    return response.ok;
  } catch {
    console.error("Hotel email unavailable");
    return false;
  }
}
export const emailOwner = (hotel: string) => send(hotel, "owner", registeredEmail(hotel));
export const emailSubmitted = (hotel: string, name: string, offers: number) =>
  send(hotel, "owner", submittedEmail(hotel, name, offers));
export const emailDeclined = (to: string, name: string, reason: string) =>
  send(to, "hotel", declinedEmail(name, reason));
export const emailApproved = (to: string, name: string, live: number) =>
  send(to, "hotel", approvedEmail(name, live));
