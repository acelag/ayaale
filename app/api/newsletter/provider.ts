const list = Number(process.env.BREVO_LIST_ID);
const templateId = Number(process.env.BREVO_DOI_TEMPLATE_ID);
const key = process.env.BREVO_API_KEY;
const sender = process.env.BREVO_SENDER_EMAIL;
const valid = (n: number) => Number.isSafeInteger(n) && n > 0;
export const enabled =
  process.env.NODE_ENV === "production" && !!key && !!sender && valid(list) && valid(templateId);
async function request(path: string, body?: object) {
  if (!enabled) throw Error("Disabled");
  const r = await fetch("https://api.brevo.com/v3/" + path, {
    method: body ? "POST" : "GET",
    headers: { "api-key": key!, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
    signal: AbortSignal.timeout(10000),
  });
  if (!r.ok) throw Error("Email provider unavailable");
  return r;
}
export async function subscribe(email: string) {
  await request("contacts/doubleOptinConfirmation", {
    email,
    includeListIds: [list],
    templateId,
    redirectionUrl: "https://ayaale.com/#offers",
  });
}
export async function audience() {
  const data = await (await request("contacts/lists/" + list)).json();
  if (!Number.isSafeInteger(data.totalSubscribers)) throw Error("Missing count");
  return { name: data.name, count: data.totalSubscribers };
}
export function escapeHTML(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll("{", "&#123;")
    .replaceAll("}", "&#125;")
    .replaceAll("\n", "<br>");
}
export async function campaign(subject: string, message: string) {
  const htmlContent = `<div style="max-width:560px;margin:auto;font:16px/1.6 Arial;color:#143c34"><img src="https://ayaale.com/ayaale-logo.png" width="104" height="32" alt="Ayaale" style="display:block" /><h1 style="font-size:24px">${escapeHTML(subject)}</h1><p>${escapeHTML(message)}</p><p><a style="display:inline-block;padding:12px 18px;background:#125948;color:white;border-radius:10px" href="https://ayaale.com/#offers">Explore offers</a></p><small>You subscribed to Ayaale promotions. <a href="{{ unsubscribe }}">Unsubscribe</a></small></div>`;
  const { id } = await (
    await request("emailCampaigns", {
      name: "Ayaale " + new Date().toISOString(),
      subject,
      sender: { name: "Ayaale", email: sender },
      recipients: { listIds: [list] },
      htmlContent,
    })
  ).json();
  if (!valid(id)) throw Error("Invalid campaign");
  await request("emailCampaigns/" + id + "/sendNow", {});
  return id;
}
