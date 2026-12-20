import { allowed, session, settings } from "../../gate";
import { districts } from "../../offer-locations";
import { categories, inBounds } from "../../destinations/place";
import { getPhoto, places, savePlace } from "../../destinations/store";
import { compressCover } from "../offers/compress";
const fail = (error: string, status = 400) => Response.json({ error }, { status });
export async function GET(req: Request) {
  const admin = await session("super");
  const id = new URL(req.url).searchParams.get("photo");
  if (!admin && (!id || !(await allowed(await settings())))) return fail("Access denied", 403);
  try {
    const rows = await places();
    if (!id) return Response.json(rows, { headers: { "Cache-Control": "private, no-store" } });
    if (!rows.some((p) => p.id === id && p.photo && (admin || p.published)))
      return fail("Not found", 404);
    const data = await getPhoto(id);
    if (!data) return fail("Not found", 404);
    return new Response(new Uint8Array(Buffer.from(data, "base64")), {
      headers: { "Content-Type": "image/webp", "Cache-Control": "private, no-store" },
    });
  } catch {
    return fail("Cannot load places. Check destination storage.", 503);
  }
}
export async function POST(req: Request) {
  const origin = req.headers.get("origin");
  if (
    !origin ||
    !URL.canParse(origin) ||
    new URL(origin).host !== req.headers.get("host") ||
    !(await session("super"))
  )
    return fail("Access denied", 403);
  if (Number(req.headers.get("content-length")) > 11_000_000)
    return fail("Choose a photo under 10 MB.");
  const f = await req.formData().catch(() => null);
  if (!f) return fail("Check the form.");
  const text = (key: string) => String(f.get(key) ?? "").trim();
  const name = text("name"),
    town = text("town"),
    district = text("district"),
    category = text("category"),
    description = text("description"),
    lat = Number(text("lat")),
    lng = Number(text("lng"));
  if (
    !name ||
    !town ||
    !description ||
    name.length > 100 ||
    town.length > 80 ||
    description.length > 800 ||
    !districts.includes(district) ||
    !categories.includes(category) ||
    !inBounds(lat, lng)
  )
    return fail("Check the place details and Sri Lankan map coordinates.");
  const photo = f.get("photo");
  let cover: string | undefined;
  if (photo instanceof File && photo.size) {
    if (photo.size > 10_000_000) return fail("Choose a photo under 10 MB.");
    try {
      cover = (await compressCover(Buffer.from(await photo.arrayBuffer()))).toString("base64");
    } catch {
      return fail("Use a JPEG, PNG or WebP photo.");
    }
  }
  try {
    const list = await places(),
      old = list.find((p) => p.id === text("id"));
    if (text("id") && (!old || old.revision !== text("revision")))
      return fail("This place changed. Refresh before editing.", 409);
    const item = {
      name,
      town,
      district,
      category,
      description,
      lat,
      lng,
      id: old?.id ?? crypto.randomUUID(),
      published: f.has("published"),
      photo: !!cover || (!!old?.photo && !f.has("removePhoto")),
      revision: crypto.randomUUID(),
    };
    await savePlace(item, cover);
    return Response.json(item);
  } catch {
    return fail("Could not save the place. Check destination storage.", 503);
  }
}
