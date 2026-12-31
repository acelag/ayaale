import type { NextConfig } from "next";
import { readdirSync } from "node:fs";

// Discover only explicitly public, static routes. Dynamic pages need a data source.
const publicRoutes = readdirSync("app/(public)", { recursive: true, encoding: "utf8" })
  .map((file) => file.replaceAll("\\", "/"))
  .filter((file) => /^(?:[a-z0-9][a-z0-9-]*\/)+page\.[jt]sx?$/.test(file))
  .map((file) => "/" + file.slice(0, file.lastIndexOf("/")))
  .sort();
const nextConfig: NextConfig = {
  async redirects() {
    return [
      { source: "/destinations", destination: "/map", permanent: true },
      // Render's own address is a second copy of the site, where sign-in is refused. Its health
      // check, under /api, still has to answer there.
      {
        source: "/:path((?!api/).*)",
        has: [{ type: "host", value: "ayaale.onrender.com" }],
        destination: "https://ayaale.com/:path",
        permanent: false,
      },
    ];
  },
  async headers() {
    const rules = {
      // Only Ayaale may show its pages inside another page.
      "Content-Security-Policy": "frame-ancestors 'self'",
      "X-Frame-Options": "SAMEORIGIN",
      // Files are only ever used as the type they are sent as.
      "X-Content-Type-Options": "nosniff",
      // Other sites learn that a visitor came from Ayaale, but not from which page.
      "Referrer-Policy": "strict-origin-when-cross-origin",
      "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
      // Browsers that have visited once always use the secure address.
      ...(process.env.NODE_ENV === "production" && {
        "Strict-Transport-Security": "max-age=31536000",
      }),
    };
    return [
      {
        source: "/:path*",
        headers: Object.entries(rules).map(([key, value]) => ({ key, value })),
      },
    ];
  },
  poweredByHeader: false,
  env: { AYAALE_PUBLIC_ROUTES: JSON.stringify(publicRoutes) },
};
export default nextConfig;
