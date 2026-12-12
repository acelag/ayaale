import { allowed, settings, session } from "../../gate";
import { existsSync, mkdirSync, readFileSync, writeFileSync, renameSync } from "node:fs";
import type { Hotel } from "../../card";
import { seed } from "./seed";
const file = ".stayday/offers.json";
function save(rows: Hotel[]) {
  mkdirSync(".stayday", { recursive: true });
  writeFileSync(file + ".tmp", JSON.stringify(rows));
  renameSync(file + ".tmp", file);
}
function read(): Hotel[] {
  if (!existsSync(file)) save(seed(Date.now()));
  return JSON.parse(readFileSync(file, "utf8"));
}
export async function GET() {
  if (!(await allowed(await settings())))
    return new Response(null, { status: 401, headers: { "Cache-Control": "no-store" } });
  return Response.json(read(), { headers: { "Cache-Control": "no-store" } });
}
export async function POST(req: Request) {
  if (!(await session("owner"))) return new Response(null, { status: 403 });
  const fail = (message: string, status = 400) => Response.json({ message }, { status });
  const host = req.headers.get("host");
  if (
    process.env.NODE_ENV !== "development" ||
    !host ||
    !/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host) ||
    req.headers.get("origin") !== "http://" + host ||
    req.headers.get("content-type") !== "application/json"
  )
    return fail("Editing is limited to the local development server.", 403);
  const body = await req.json().catch(() => null);
  if (!body || typeof body.id !== "string") return fail("Invalid offer.");
  const rows = read();
  const index = rows.findIndex((h) => h.id === body.id);
  if (body.id && index < 0) return fail("This offer no longer exists.", 404);
  if (body.remove === true && index >= 0) rows.splice(index, 1);
  else {
    const { name, city, room, meal, category, image, rate, discount, expires } = body;
    if (
      ![name, city, room, meal].every(
        (v) => typeof v === "string" && v.trim() && v.length <= 100,
      ) ||
      !["Beach", "Hill country", "City"].includes(category) ||
      typeof image !== "string" ||
      image.length > 2048 ||
      !image.startsWith("https://") ||
      !URL.canParse(image) ||
      !Number.isInteger(rate) ||
      rate < 1 ||
      rate > 99999999 ||
      !Number.isInteger(discount) ||
      discount < 1 ||
      discount > 99 ||
      !Number.isSafeInteger(expires) ||
      expires <= Date.now() ||
      expires > 8640000000000000
    )
      return fail("Check the details, HTTPS photo URL and future expiry date.");
    const row = {
      id: body.id || crypto.randomUUID(),
      name,
      city,
      room,
      meal,
      category,
      image,
      rate,
      discount,
      expires,
    };
    if (index < 0) rows.unshift(row);
    else rows[index] = row;
  }
  save(rows);
  return Response.json(rows);
}
