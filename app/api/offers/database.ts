import type { Hotel } from "../../card";
type Row = {
  views: number;
  payload: Hotel & { accountId?: string };
  revision: string;
  cover?: string;
};
async function request(query: string, method = "GET", body?: object, rpc = false): Promise<Row[]> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL,
    key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw Error("Missing database configuration");
  const res = await fetch(
    url + "/rest/v1/" + (rpc ? "rpc/ayaale_record_view" : "ayaale_offer_store?" + query),
    {
      method,
      headers: {
        apikey: key,
        ...(key.startsWith("eyJ") ? { Authorization: "Bearer " + key } : {}),
        "Content-Type": "application/json",
        Prefer: "return=representation",
      },
      body: body ? JSON.stringify(body) : undefined,
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(12000),
    },
  );
  if (!res.ok) throw Error("Offer storage response " + res.status);
  if (rpc) return [];
  return res.json();
}
export const recordView = (id: string) => request("", "POST", { offer_id: id }, true);
export const inventory = () =>
  request("select=payload,revision,views&order=created_at.desc,id.asc");
export async function coverBytes(image: string) {
  const [row] = await request(
    "select=cover&payload->>image=eq." + encodeURIComponent(image) + "&limit=1",
  );
  return row?.cover ? Buffer.from(row.cover, "base64") : null;
}
export async function persist(
  id: string,
  original?: Row,
  payload?: Row["payload"],
  upload?: Buffer,
) {
  const query =
    "select=payload,revision" +
    (original ? "&id=eq." + encodeURIComponent(id) + "&revision=eq." + original.revision : "");
  const updated = await request(
    query,
    !payload ? "DELETE" : original ? "PATCH" : "POST",
    payload
      ? {
          id,
          payload,
          revision: crypto.randomUUID(),
          cover: upload
            ? upload.toString("base64")
            : original?.payload.image === payload.image
              ? undefined
              : null,
        }
      : undefined,
  );
  return updated.length === 1;
}
