import { NextResponse, type NextRequest } from "next/server";
import {
  localHost,
  localTesting,
  previewCookie,
  skipLocalPin,
  unlocked,
} from "./app/local-testing";

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (localTesting) {
    if (!localHost(request.headers.get("host"))) return new NextResponse(null, { status: 403 });
    if (skipLocalPin && pathname === "/test-access")
      return NextResponse.redirect(new URL("/", request.url));
    if (
      ![
        "/test-access",
        "/access",
        "/ayaale-icon.svg",
        "/ayaale-logo.svg",
        "/ayaale-logo-white.svg",
        "/apple-icon.png",
        "/ayaale-logo.png",
        "/ayaale-logo-white.png",
      ].includes(pathname) &&
      !unlocked(request.cookies.get(previewCookie)?.value)
    ) {
      if (pathname.startsWith("/api/") || request.method !== "GET")
        return new NextResponse(null, { status: 401 });
      const url = new URL("/test-access", request.url);
      url.searchParams.set("next", pathname + search);
      return NextResponse.redirect(url);
    }
  }
  if (pathname.startsWith("/api/")) return NextResponse.next();
  const headers = new Headers(request.headers);
  headers.set("x-ayaale-path", pathname);
  return NextResponse.next({ request: { headers } });
}
export const config = { matcher: ["/((?!_next/|favicon.ico).*)"] };
