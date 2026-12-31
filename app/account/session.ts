import { localTesting } from "../local-testing";
import { testerActive } from "../api/testers/store";
import { cookies } from "next/headers";
import { createHmac, timingSafeEqual } from "node:crypto";
export const accountCookie = "ayaale-member";
export const flowCookie = "ayaale-verification";
export const options = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
};
export type Role = "hotel" | "traveller";
function signature(body: string) {
  const key = process.env.AYAALE_KEY;
  if (!key) throw Error("Missing signing key");
  return createHmac("sha256", key)
    .update((localTesting ? "local-test:" : "") + "member-v1:" + body)
    .digest("base64url");
}
export function sign(kind: string, role: Role, value: string, seconds: number) {
  const body = [kind, role, value, Date.now() + seconds * 1000].join(".");
  return body + "." + signature(body);
}
export async function verified(kind: string): Promise<{ role: Role; value: string } | null> {
  const raw = (await cookies()).get(kind)?.value;
  if (!raw) return null;
  const [name, role, value, end, mac, ...rest] = raw.split(".");
  if (
    rest.length ||
    name !== kind ||
    !value ||
    !(Number(end) > Date.now()) ||
    !mac ||
    (role !== "hotel" && role !== "traveller")
  )
    return null;
  const expected = Buffer.from(signature([name, role, value, end].join(".")));
  const actual = Buffer.from(mac);
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return null;
  return { role, value };
}
/** A sign-in that has started: its proof, and the address a code was sent to. */
export async function startedFlow() {
  const flow = await verified(flowCookie);
  if (!flow) return null;
  const [verifier, address = ""] = flow.value.split("~");
  return { role: flow.role, verifier, email: Buffer.from(address, "base64url").toString() };
}
export const flowValue = (verifier: string, email = "") =>
  verifier + "~" + Buffer.from(email).toString("base64url");
/** Marks a tester's session, which is checked again on every visit. */
export const testerMark = "~test";
export type Member = { role: Role; value: string; tester?: boolean };
export async function member(): Promise<Member | null> {
  const user = await verified(accountCookie);
  if (!user?.value.endsWith(testerMark)) return user;
  const value = user.value.slice(0, -testerMark.length);
  return (await testerActive(value)) ? { role: user.role, value, tester: true } : null;
}
