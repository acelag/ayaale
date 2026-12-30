import { withProfiles } from "../offers/profiles";
import { published } from "../../offer-status";
import { existsSync, mkdirSync, readFileSync, writeFileSync, renameSync } from "node:fs";
import { allowed, settings, session } from "../../gate";
import { publicOffers, read } from "../offers/store";
import { approvedHotels, originalHotel } from "../hotels/store";
import { inventory } from "../offers/database";
const production = process.env.NODE_ENV === "production";
const file = ".stayday/metrics.json";
type Row = { day: string; metric: string; label: string; hits: number };
function local(): Row[] {
  return existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : [];
}
function date(offset = 0) {
  return new Date(Date.now() + 19800000 - offset * 86400000).toISOString().slice(0, 10);
}
async function database(path: string, body?: object) {
  const key = process.env.SUPABASE_SECRET_KEY!;
  const res = await fetch(process.env.NEXT_PUBLIC_SUPABASE_URL + "/rest/v1/" + path, {
    method: body ? "POST" : "GET",
    headers: {
      apikey: key,
      ...(key.startsWith("eyJ") ? { Authorization: "Bearer " + key } : {}),
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
    redirect: "error",
  });
  if (!res.ok) throw Error("Metrics unavailable");
  return res;
}
const pages = ["Home", "Offer", "Trips", "Converter"];
const offers = [
  "Trip offer view",
  "Trip offer saved",
  "Booking marked",
  "Call",
  "WhatsApp",
  "Save",
  "Share",
  "Offer",
];
export async function POST(req: Request) {
  const origin = req.headers.get("origin");
  if (
    !origin ||
    !URL.canParse(origin) ||
    new URL(origin).host !== req.headers.get("host") ||
    req.headers.get("content-type") !== "application/json" ||
    Number(req.headers.get("content-length")) > 512
  )
    return new Response(null, { status: 403 });
  const empty = () => new Response(null, { status: 204 });
  if ((await session("super")) || (await session("hotel"))) return empty();
  const { metric, id, device, source } = (await req.json().catch(() => null)) ?? {};
  const invalid = () => new Response(null, { status: 400 });
  if (![...pages, ...offers, "Trip created", "Currency selection"].includes(metric))
    return invalid();
  if (!(await allowed(await settings()))) return new Response(null, { status: 403 });
  const counters: { metric: string; label: string }[] = [];
  if (pages.includes(metric)) {
    if (
      !["Direct", "Internal", "Search", "Social", "Referral"].includes(source) ||
      !["Small", "Medium", "Large"].includes(device)
    )
      return invalid();
    counters.push(
      { metric: "Page", label: metric },
      { metric: "Screen", label: device },
      { metric: "Source", label: source },
    );
  }
  if (offers.includes(metric)) {
    if (
      typeof id !== "string" ||
      !/^[-\w]{1,64}$/.test(id) ||
      !(await publicOffers()).some((h) => h.id === id)
    )
      return invalid();
    counters.push({ metric, label: id });
  } else if (!pages.includes(metric)) counters.push({ metric, label: "" });
  if (production) await database("rpc/ayaale_count", { counters });
  else {
    const rows = local(),
      day = date();
    for (const c of counters) {
      const row = rows.find((r) => r.day === day && r.metric === c.metric && r.label === c.label);
      if (row) row.hits++;
      else rows.push({ ...c, day, hits: 1 });
    }
    mkdirSync(".stayday", { recursive: true });
    writeFileSync(file + ".tmp", JSON.stringify(rows));
    renameSync(file + ".tmp", file);
  }
  return empty();
}
async function rowsSince(start: string) {
  if (!production) return local().filter((r) => r.day >= start);
  const rows: Row[] = [];
  for (;;) {
    const batch: Row[] = await (
      await database(
        "ayaale_metrics?day=gte." +
          start +
          "&order=day,metric,label&limit=500&offset=" +
          rows.length,
      )
    ).json();
    rows.push(...batch);
    if (batch.length < 500) return rows;
  }
}
export async function GET(req: Request) {
  if (!(await session("super"))) return new Response(null, { status: 403 });
  const range = Number(new URL(req.url).searchParams.get("days"));
  const days = Array.from({ length: [1, 7, 30].includes(range) ? range : 7 }, (_, i) =>
    date(i),
  ).reverse();
  const [rows, items, approved] = await Promise.all([
    rowsSince(days[0]).catch(() => null),
    production
      ? inventory()
      : (async () => {
          const views = existsSync(".stayday/views.json")
            ? JSON.parse(readFileSync(".stayday/views.json", "utf8"))
            : {};
          return (await read()).map((payload) => ({ payload, views: views[payload.id] ?? 0 }));
        })(),
    approvedHotels(),
  ]);
  const branded = await withProfiles(items.map((i) => i.payload));
  return Response.json(
    {
      days,
      rows,
      items: items.map(({ payload, views }, index) => ({
        logo: branded[index].logo,
        id: payload.id,
        name: payload.name,
        views,
        active: published(payload, Date.now()) && approved.has(payload.accountId ?? originalHotel),
      })),
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
