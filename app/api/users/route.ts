import { session } from "../../gate";
import { deleteAccount, summary } from "../account/store";
import { findTester } from "../testers/store";
import { uuid } from "../trips/store";
import { directory } from "./directory";

const headers = { "Cache-Control": "private, no-store" };
const fail = (message: string, status: number) => Response.json({ message }, { status, headers });
export async function GET() {
  if (!(await session("super"))) return new Response(null, { status: 403, headers });
  try {
    return Response.json(
      { ...(await directory()), local: process.env.NODE_ENV !== "production" },
      { headers },
    );
  } catch {
    return Response.json(
      { error: "Could not load the account directory." },
      { status: 503, headers },
    );
  }
}
/** Shows what an account holds, or deletes it, just as its owner could. */
export async function POST(req: Request) {
  const origin = req.headers.get("origin");
  if (
    !origin ||
    !URL.canParse(origin) ||
    new URL(origin).host !== req.headers.get("host") ||
    req.headers.get("content-type") !== "application/json" ||
    !(await session("super"))
  )
    return fail("Please sign in.", 403);
  const { action, id, confirm } = (await req.json().catch(() => null)) ?? {};
  if (typeof id !== "string" || !uuid(id)) return fail("Invalid request.", 400);
  if (action === "summary") {
    try {
      return Response.json(await summary(id), { headers });
    } catch {
      return fail("Could not load what this account holds. Try again.", 503);
    }
  }
  if (action !== "delete") return fail("Invalid request.", 400);
  if (typeof confirm !== "string" || confirm.trim().toLowerCase() !== "delete")
    return fail("Nothing was deleted. Type the word “delete” to confirm.", 400);
  try {
    // Looked up when it still exists. A second try, after a half-finished one, may find it gone.
    if (await findTester(id).catch(() => null))
      return fail("Remove this test login under Testers.", 409);
    await deleteAccount(id);
    return Response.json({ deleted: true }, { headers });
  } catch (e) {
    console.error("Account not deleted", e instanceof Error ? e.message : "");
    return fail("Not everything could be deleted. The account is still there, so try again.", 503);
  }
}
