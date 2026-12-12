import { recordView, inventory, coverBytes, persist } from "./database";
import { compressCover } from "./compress";
import { cleanContact } from "../../contact";
import { hash, matches, allowed, settings, session } from "../../gate";
import { existsSync, mkdirSync, readFileSync, writeFileSync, renameSync, rmSync } from "node:fs";
import { kinds, type Hotel } from "../../card";
import { seed } from "./seed";
const production = process.env.NODE_ENV === "production";
const file = ".stayday/offers.json";
// Existing local inventory belongs to the original hotel account.
type StoredOffer = Hotel & { accountId?: string };
const hotelId = "original-hotel";
const assigned = (h: StoredOffer) => (h.accountId ?? hotelId) === hotelId;
function save(rows: StoredOffer[]) {
  mkdirSync(".stayday", { recursive: true });
  writeFileSync(file + ".tmp", JSON.stringify(rows));
  renameSync(file + ".tmp", file);
}
async function read(): Promise<StoredOffer[]> {
  if (production) return (await inventory()).map((r) => r.payload);
  if (!existsSync(file)) save(seed(Date.now()));
  return JSON.parse(readFileSync(file, "utf8"));
}
const counterFile = ".stayday/views.json";
function localViews(): Record<string, number> {
  return existsSync(counterFile) ? JSON.parse(readFileSync(counterFile, "utf8")) : {};
}
async function managedOffers() {
  if (production)
    return (await inventory())
      .filter((r) => assigned(r.payload))
      .map((r) => ({ ...r.payload, views: r.views }));
  const counts = localViews();
  return (await read()).filter(assigned).map((h) => ({ ...h, views: counts[h.id] ?? 0 }));
}
async function view(id: string) {
  if ((await session("hotel")) || (await session("super")))
    return new Response(null, { status: 204 });
  if (!(await allowed(await settings()))) return new Response(null, { status: 403 });
  if (production) await recordView(id);
  else if ((await read()).some((h) => h.id === id && h.expires > Date.now())) {
    const counts = localViews();
    counts[id] = (counts[id] ?? 0) + 1;
    writeFileSync(counterFile + ".tmp", JSON.stringify(counts));
    renameSync(counterFile + ".tmp", counterFile);
  }
  return new Response(null, { status: 204 });
}
const coverPrefix = "/api/offers?cover=";
const localCover = /^\/api\/offers\?cover=[a-f0-9-]{36}$/;
function pathFor(image: string) {
  return ".stayday/covers/" + image.slice(coverPrefix.length) + ".webp";
}
export async function GET(req: Request) {
  const cover = new URL(req.url).searchParams.get("cover");
  if (cover !== null) {
    const image = coverPrefix + cover;
    if (!localCover.test(image)) return new Response(null, { status: 404 });
    const row = (await read()).find((h) => h.image === image);
    if (
      !row ||
      !(
        ((await session("hotel")) && assigned(row)) ||
        (row.expires > Date.now() && (await allowed(await settings())))
      )
    )
      return new Response(null, { status: 404 });
    const bytes = production
      ? await coverBytes(image)
      : existsSync(pathFor(image))
        ? readFileSync(pathFor(image))
        : null;
    if (!bytes) return new Response(null, { status: 404 });
    return new Response(new Uint8Array(bytes), {
      headers: {
        "Content-Type": "image/webp",
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  }
  const manage = new URL(req.url).searchParams.get("manage") === "1";
  if (!(manage ? await session("hotel") : await allowed(await settings())))
    return new Response(null, { status: 401, headers: { "Cache-Control": "no-store" } });
  return Response.json(
    manage
      ? await managedOffers()
      : (await read())
          .filter((h) => h.expires > Date.now())
          .map((h) => ({ ...h, accountId: undefined })),
    { headers: { "Cache-Control": "no-store" } },
  );
}
export async function POST(req: Request) {
  const fail = (message: string, status = 400) => Response.json({ message }, { status });
  const multipart = req.headers.get("content-type")?.startsWith("multipart/form-data;");
  const host = req.headers.get("host");
  if (
    !host ||
    (production
      ? !["ayaale.com", "www.ayaale.com", "ayaale.onrender.com"].includes(host)
      : !/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host)) ||
    req.headers.get("origin") !== (production ? "https://" : "http://") + host ||
    (!multipart && req.headers.get("content-type") !== "application/json")
  )
    return fail("Invalid request origin or format.", 403);
  let upload: Buffer | undefined;
  let body;
  if (multipart) {
    if (!(await session("hotel"))) return fail("Please sign in.", 403);
    const max = 10 * 1024 * 1024;
    if (Number(req.headers.get("content-length")) > max + 65536)
      return fail("Cover photo exceeds 10 MB.", 413);
    try {
      const form = await req.formData();
      body = JSON.parse(String(form.get("offer")));
      const file = form.get("cover");
      if (!(file instanceof File) || !file.size || file.size > max)
        return fail("Choose a photo up to 10 MB.");
      upload = await compressCover(Buffer.from(await file.arrayBuffer()));
    } catch {
      return fail("Could not read the image. Choose another JPG, PNG or WebP photo.");
    }
  } else body = await req.json().catch(() => null);
  if (!body || typeof body.id !== "string") return fail("Invalid offer.");
  if (body.action === "view" && !multipart && body.id.length <= 64) return view(body.id);
  const scoped = body.action === "contact" || body.action === "loadContact";
  if (scoped) {
    const [expiry, signature] = String(body.token).split(".");
    if (
      !body.id ||
      Number(expiry) <= Date.now() ||
      !matches(hash(JSON.stringify(["contact", body.id, expiry])), signature)
    )
      return fail("Invalid or expired contact link.", 403);
  } else if (!(await session("hotel"))) return fail("Please sign in.", 403);
  const snapshot = production ? await inventory() : null;
  const rows = snapshot ? snapshot.map((r) => ({ ...r.payload })) : await read();
  const conflict = () => fail("Offer changed. Refresh and try again.", 409);
  const index = rows.findIndex((h) => h.id === body.id);
  if (body.id && index < 0) return fail("This offer no longer exists.", 404);
  if (!scoped && index >= 0 && !assigned(rows[index])) return fail("Offer unavailable.", 403);
  if (body.action === "invite" && index >= 0) {
    const expiry = String(Date.now() + 86400000);
    return Response.json({
      token: body.id + "." + expiry + "." + hash(JSON.stringify(["contact", body.id, expiry])),
    });
  }
  const contact = cleanContact(body.contact);
  if (scoped) {
    const h = rows[index];
    if (body.action === "contact") {
      if (!contact) return fail("Enter a valid number for each selected method.");
      h.contact = contact;
      if (snapshot) {
        if (!(await persist(h.id, snapshot[index], h))) return conflict();
      } else save(rows);
    }
    return Response.json({ name: h.name, city: h.city, contact: h.contact });
  }
  const previous = rows[index]?.image;
  if (body.remove === true && index >= 0) rows.splice(index, 1);
  else {
    if (!contact) return fail("Enter a valid number for each selected method.");
    const kind = body.kind ?? "Stays";
    if (!kinds.includes(kind)) return fail("Invalid offer type.");
    const { name, city, room, meal, category, rate, discount, expires } = body;
    const image = upload ? coverPrefix + crypto.randomUUID() : body.image;
    if (
      ![name, city, room, meal].every(
        (v) => typeof v === "string" && v.trim() && v.length <= 100,
      ) ||
      !["Beach", "Hill country", "City"].includes(category) ||
      typeof image !== "string" ||
      image.length > 2048 ||
      (!upload &&
        !(localCover.test(image) && image === previous) &&
        !(image.startsWith("https://") && URL.canParse(image))) ||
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
      accountId: hotelId,
      kind,
      contact,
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
    if (upload && !production) {
      mkdirSync(".stayday/covers", { recursive: true });
      writeFileSync(pathFor(image), upload, { flag: "wx" });
    }
    if (index < 0) rows.unshift(row);
    else rows[index] = row;
  }
  if (snapshot) {
    const updated = body.remove === true && index >= 0 ? undefined : rows[index < 0 ? 0 : index];
    if (!(await persist(updated?.id ?? body.id, snapshot[index], updated, upload)))
      return conflict();
  } else save(rows);
  if (
    !production &&
    previous &&
    localCover.test(previous) &&
    !rows.some((h) => h.image === previous)
  )
    rmSync(pathFor(previous), { force: true });
  return Response.json(await managedOffers(), {
    headers: upload ? { "X-Cover-Bytes": String(upload.length) } : {},
  });
}
