import { createHash } from "node:crypto";
import { hotelLogos } from "../hotel-profile/store";

const prefix = "data:image/webp;base64,";
const limit = 5000;
// Recently used logos by address, so most requests never reach storage.
const kept = new Map<string, Buffer>();
let loading: Promise<void> | undefined;

/**
 * A logo's own address, for pages to use instead of the image itself. It comes from the
 * image, so browsers can keep it for good, and it doesn't reveal the hotel's account.
 */
export function logoAddress(logo?: string | null) {
  if (!logo?.startsWith(prefix)) return undefined;
  const id = createHash("sha256").update(logo).digest("hex").slice(0, 32);
  if (!kept.has(id)) {
    if (kept.size >= limit) kept.delete(kept.keys().next().value!);
    kept.set(id, Buffer.from(logo.slice(prefix.length), "base64"));
  }
  return "/api/hotel-logo?id=" + id;
}
export async function logoBytes(id: string) {
  if (!kept.has(id)) {
    // Many logos are asked for at once after a restart. They share one read.
    loading ??= hotelLogos()
      .then((logos) => logos.forEach(logoAddress))
      .finally(() => (loading = undefined));
    await loading;
  }
  return kept.get(id);
}
