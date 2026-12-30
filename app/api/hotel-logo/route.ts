import { logoBytes } from "./logos";

/** Hotel logos are public. Their addresses can't be guessed and only appear with offers. */
export async function GET(req: Request) {
  const fail = (status: number) =>
    new Response(null, { status, headers: { "Cache-Control": "no-store" } });
  const id = new URL(req.url).searchParams.get("id") ?? "";
  if (!/^[a-f0-9]{32}$/.test(id)) return fail(404);
  try {
    const bytes = await logoBytes(id);
    if (!bytes) return fail(404);
    return new Response(new Uint8Array(bytes), {
      headers: {
        "Content-Type": "image/webp",
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return fail(503);
  }
}
