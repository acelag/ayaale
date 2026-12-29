import { due, valid, type Feed } from "../../currency-converter/rates";

export const dynamic = "force-dynamic";
// Kept in memory, so all visitors share one request a day to the rate service.
let saved: Feed | undefined;
let tried = 0;
let loading: Promise<void> | undefined;

async function refresh() {
  tried = Date.now();
  try {
    const response = await fetch("https://open.er-api.com/v6/latest/USD", {
      signal: AbortSignal.timeout(12000),
      cache: "no-store",
    });
    const data: Feed = await response.json();
    if (!response.ok || !valid(data)) throw Error();
    const { rates, time_last_update_unix, time_next_update_unix } = data;
    saved = { rates, time_last_update_unix, time_next_update_unix };
  } catch (error) {
    // The last rates are still useful. The next visitor after a short wait tries again.
    const { message, cause } = error as Error;
    console.error("Could not load exchange rates:", message, (cause as Error)?.message ?? "");
  }
}
export async function GET() {
  if (!saved || due(saved, Date.now())) {
    if (Date.now() - tried > (saved ? 600000 : 15000))
      loading ??= refresh().finally(() => (loading = undefined));
    await loading;
  }
  const headers = { "Cache-Control": "no-store" };
  return saved
    ? Response.json(saved, { headers })
    : Response.json({ error: "Rates unavailable" }, { status: 502, headers });
}
