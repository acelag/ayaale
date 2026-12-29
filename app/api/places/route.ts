import { duplicate, todayInSriLanka } from "../../map/place-review";
import { parsePlaces, prepareImport } from "../../map/place-import";
import candidates from "../../map/nsdi-candidates.json";
import { filterPlaces } from "../../map/place-filter";
import { distance } from "../../map/distance";
import { isCity, resolve } from "../../trips/sri-lanka";
import { readVisit } from "../../map/visit";
import { allowed, session, settings } from "../../gate";
import { districts } from "../../offer-locations";
import { categories, inBounds } from "../../map/place";
import { getPhoto, places, savePlace, insertDrafts } from "../../map/store";
import { compressCover } from "../offers/compress";
const fail = (error: string, status = 400) => Response.json({ error }, { status });
// Optional proximity search. Distances are straight-line kilometres from the supplied pin.
function proximity(params: URLSearchParams) {
  const number = (name: string) => {
    const value = params.get(name)?.trim();
    return value && /^[-+]?(?:\d+\.?\d*|\.\d+)$/.test(value) ? Number(value) : NaN;
  };
  if (!["lat", "lng", "radiusKm"].some((key) => params.has(key))) return undefined;
  const lat = number("lat"),
    lng = number("lng");
  const radiusKm = params.has("radiusKm") ? number("radiusKm") : 15;
  if (!inBounds(lat, lng) || !Number.isFinite(radiusKm) || radiusKm <= 0) return null;
  return { lat, lng, radiusKm };
}

export async function GET(req: Request) {
  const admin = await session("super");
  const params = new URL(req.url).searchParams,
    id = params.get("photo"),
    manage = params.has("manage");
  if (!admin && (manage || !(await allowed(await settings())))) return fail("Access denied", 403);
  const near = id ? undefined : proximity(params);
  if (near === null)
    return fail("Provide Sri Lankan lat and lng coordinates and a positive radiusKm.");
  try {
    const rows = await places();
    if (!id) {
      const placeId = params.get("id");
      const results = filterPlaces(
        rows.filter((p) => (manage || p.published) && (placeId === null || p.id === placeId)),
        {
          q: params.get("q") ?? "",
          district: params.get("district") ?? "",
          town: params.get("town") ?? "",
          category: params.get("category") ?? "",
        },
      );
      const output = near
        ? results
            .map((p) => ({
              ...p,
              distanceKm: distance([near.lat, near.lng], [p.lat, p.lng]),
            }))
            .filter((p) => p.distanceKm <= near.radiusKm)
            .sort((a, b) => a.distanceKm - b.distanceKm || a.id.localeCompare(b.id))
        : results;
      return Response.json(output, { headers: { "Cache-Control": "private, no-store" } });
    }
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
  if (f.has("batch")) {
    const csv = f.get("csv");
    let input;
    if (f.get("batch") === "nsdi") input = candidates;
    else {
      if (typeof csv !== "string" || csv.length > 1000000) return fail("Choose a CSV up to 1 MB.");
      try {
        input = parsePlaces(csv);
      } catch (e) {
        return fail(e instanceof Error ? e.message : "Check the CSV.");
      }
    }
    try {
      const { ready, report, token } = prepareImport(input, await places());
      if (!f.has("confirm")) return Response.json({ report, token, count: ready.length });
      if (token !== f.get("confirm") || !ready.length)
        return fail("The import changed. Preview it again.", 409);
      await insertDrafts(ready);
      return Response.json({ added: ready });
    } catch {
      return fail("Could not import places. Refresh and preview again.", 503);
    }
  }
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
    (!description && f.has("published")) ||
    name.length > 100 ||
    town.length > 80 ||
    description.length > 800 ||
    !districts.includes(district) ||
    !categories.includes(category) ||
    !inBounds(lat, lng)
  )
    return fail("Check the place details and Sri Lankan map coordinates.");
  const area = text("area") || undefined;
  if (area && !isCity(area)) return fail("Choose a planner area.");
  let visit;
  try {
    visit = readVisit(f);
  } catch (e) {
    return fail(e instanceof Error ? e.message : "Invalid visitor details.");
  }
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
    if (f.has("published")) {
      if (
        !visit.source ||
        !visit.checked ||
        !visit.review ||
        visit.review <= todayInSriLanka() ||
        !visit.entrance
      )
        return fail(
          "Confirm the entrance, source, check date and a future review date before publishing.",
        );
      if (!area && !resolve(town) && !resolve(district))
        return fail("Choose a planner area before publishing.");
    }
    const item = {
      area,
      visit,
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
    if (
      !old ||
      item.published ||
      old.name !== name ||
      old.town !== town ||
      old.district !== district ||
      old.lat !== lat ||
      old.lng !== lng ||
      old.visit?.aliases !== visit.aliases ||
      old.visit?.si !== visit.si ||
      old.visit?.ta !== visit.ta
    ) {
      const match = duplicate(item, list);
      if (match && (match.exact || f.get("distinct") !== match.place.id)) {
        return Response.json(
          {
            error: match.reason + " · " + match.place.name + " (" + match.place.town + ").",
            duplicate: match.place.id,
            canConfirm: !match.exact,
          },
          { status: 409 },
        );
      }
    }
    await savePlace(item, cover);
    return Response.json(item);
  } catch {
    return fail("Could not save the place. Check destination storage.", 503);
  }
}
