import { member } from "../../account/session";
import { travellerDetails } from "./details";
import { summary } from "./store";

const headers = { "Cache-Control": "private, no-store" };
/** A traveller's own account, for the trips page. Each part is null if it can't be read just now. */
export async function GET() {
  const user = await member();
  if (user?.role !== "traveller") return Response.json(null, { status: 401, headers });
  const [holds, details] = await Promise.all([
    summary(user.value).catch(() => null),
    travellerDetails(user.value).catch(() => null),
  ]);
  return Response.json({ account: user.value, summary: holds, details }, { headers });
}
