import { NextResponse } from "next/server";
import { deleteAccount } from "../../api/account/store";
import { accountCookie, flowCookie, setupCookie, recentlySignedIn, member } from "../session";

const go = (status: string) =>
  new NextResponse(null, {
    status: 303,
    headers: { location: "/account?status=" + status, "Cache-Control": "no-store" },
  });
export async function POST(req: Request) {
  const origin = req.headers.get("origin");
  if (
    !origin ||
    !URL.canParse(origin) ||
    new URL(origin).host !== req.headers.get("host") ||
    !req.headers.get("content-type")?.startsWith("application/x-www-form-urlencoded")
  )
    return new Response(null, { status: 403 });
  const user = await member();
  if (!user) return go("expired");
  if (!(await recentlySignedIn())) return go("verifyAgain&role=" + user.role);
  const typed = String((await req.formData()).get("confirm") ?? "");
  if (typed.trim().toLowerCase() !== "delete") return go("unconfirmed");
  try {
    await deleteAccount(user.value);
  } catch (e) {
    console.error("Account not deleted", e instanceof Error ? e.message : "");
    return go("undeleted");
  }
  const res = go("deleted");
  res.cookies.delete(accountCookie);
  res.cookies.delete(flowCookie);
  res.cookies.delete(setupCookie);
  return res;
}
