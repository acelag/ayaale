import { createHmac, timingSafeEqual } from "node:crypto";

export const localTesting =
  process.env.NODE_ENV === "development" && /^\d{6,12}$/.test(process.env.AYAALE_TEST_PIN ?? "");
export const skipLocalPin = localTesting && process.env.AYAALE_SKIP_LOCAL_PIN === "true";
export const previewCookie = "ayaale-access";

export function localHost(host: string | null) {
  return /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(host ?? "");
}

export function previewToken(end: number) {
  const mac = createHmac("sha256", process.env.AYAALE_KEY!)
    .update(`local-preview:${process.env.AYAALE_TEST_PIN}:${end}`)
    .digest("hex");
  return end + "." + mac;
}

export function unlocked(value?: string) {
  if (skipLocalPin) return true;
  if (!localTesting || !process.env.AYAALE_KEY || !value || !/^\d{13}\.[a-f0-9]{64}$/.test(value))
    return false;
  const end = Number(value.split(".")[0]);
  return end > Date.now() && timingSafeEqual(Buffer.from(value), Buffer.from(previewToken(end)));
}
