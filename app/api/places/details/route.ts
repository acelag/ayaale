import { session } from "../../../gate";
import { searchOfficial, zooDetails, zooSource } from "./lookup";

let searches: number[] = [];
const fail = (error: string, status: number) => Response.json({ error }, { status });
export async function POST(req: Request) {
  const origin = req.headers.get("origin");
  if (
    !origin ||
    !URL.canParse(origin) ||
    new URL(origin).host !== req.headers.get("host") ||
    !(await session("super"))
  )
    return fail("Access denied", 403);
  const body = await req.json().catch(() => null);
  const { name, town, district } = body ?? {};
  if (![name, town, district].every((x) => typeof x === "string" && x.trim() && x.length <= 100))
    return fail("Enter a place name, town and district first.", 400);
  searches = searches.filter((t) => t > Date.now() - 60000);
  if (searches.length >= 10) return fail("Please wait a minute before searching again.", 429);
  searches.push(Date.now());
  const source = zooSource(name);
  try {
    if (source) {
      const response = await fetch(source, {
        redirect: "error",
        cache: "no-store",
        signal: AbortSignal.timeout(14000),
      });
      const details = response.ok && zooDetails(await response.text(), source);
      if (details) return Response.json({ details, method: "Official website" });
      return fail(
        "Could not read the current ticket table. Check the official page manually.",
        502,
      );
    }
    const key = process.env.OPENAI_API_KEY;
    if (!key)
      return fail(
        "AI web search isn’t configured here. Search official sites below or enter the details manually.",
        503,
      );
    const details = await searchOfficial(name, town, district, key);
    return details
      ? Response.json({ details, method: "AI suggestions" })
      : fail("No reliable match found. Check official sites manually.", 404);
  } catch {
    return fail("Lookup failed. Try again or check the source manually.", 502);
  }
}
