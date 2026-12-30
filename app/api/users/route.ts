import { session } from "../../gate";
import { directory } from "./directory";

const headers = { "Cache-Control": "private, no-store" };
export async function GET() {
  if (!(await session("super"))) return new Response(null, { status: 403, headers });
  try {
    return Response.json(
      { users: await directory(), local: process.env.NODE_ENV !== "production" },
      { headers },
    );
  } catch {
    return Response.json(
      { error: "Could not load the account directory." },
      { status: 503, headers },
    );
  }
}
