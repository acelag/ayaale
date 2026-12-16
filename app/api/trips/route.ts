import { existsSync, mkdirSync, readFileSync, writeFileSync, renameSync } from "node:fs";
import { member } from "../../account/session";
import { allowed, settings } from "../../gate";
import { valid } from "../../trips/model";
const headers = { "Cache-Control": "private, no-store" };
const fail = (status: number) => new Response(null, { status, headers });
async function handle(req: Request) {
  const user = await member();
  if (!user || !(await allowed(await settings()))) return fail(401);
  const id = user.value;
  const write = req.method === "PUT";
  let data, revision;
  if (write) {
    const origin = req.headers.get("origin");
    if (
      !origin ||
      !URL.canParse(origin) ||
      new URL(origin).host !== req.headers.get("host") ||
      req.headers.get("content-type") !== "application/json"
    )
      return fail(403);
    if (Number(req.headers.get("content-length")) > 2000000) return fail(413);
    const body = await req.json().catch(() => null);
    if (
      !body ||
      body.account !== id ||
      !Array.isArray(body.plans) ||
      !body.plans.every(valid) ||
      !(body.revision === null || /^[a-f0-9-]{36}$/.test(body.revision))
    )
      return fail(400);
    revision = body.revision;
    data = { plans: body.plans, revision: crypto.randomUUID() };
  }
  if (process.env.NODE_ENV !== "production") {
    const path = ".stayday/trips/" + id + ".json";
    const current = existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : null;
    if (write) {
      if ((current?.revision ?? null) !== revision) return fail(409);
      mkdirSync(".stayday/trips", { recursive: true });
      writeFileSync(path + ".tmp", JSON.stringify(data));
      renameSync(path + ".tmp", path);
    }
    return Response.json(data ?? current, { headers });
  }
  const key = process.env.SUPABASE_SECRET_KEY!;
  const insert = write && !revision;
  const filter = insert
    ? ""
    : "?user_id=eq." + id + (write ? "&revision=eq." + revision : "&select=plans,revision");
  const res = await fetch(process.env.NEXT_PUBLIC_SUPABASE_URL + "/rest/v1/ayaale_trips" + filter, {
    method: insert ? "POST" : write ? "PATCH" : "GET",
    headers: {
      apikey: key,
      ...(key.startsWith("eyJ") ? { Authorization: "Bearer " + key } : {}),
      "Content-Type": "application/json",
      Prefer: "return=representation",
    },
    body: write ? JSON.stringify(insert ? { ...data, user_id: id } : data) : undefined,
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(12000),
  });
  if (!res.ok) return fail(res.status === 409 ? 409 : 503);
  const [row] = await res.json();
  if (write && !row) return fail(409);
  return Response.json(row ?? null, { headers });
}
export { handle as GET, handle as PUT };
