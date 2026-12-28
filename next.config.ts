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
    return [{ source: "/destinations", destination: "/map", permanent: true }];
  },
  poweredByHeader: false,
  env: { AYAALE_PUBLIC_ROUTES: JSON.stringify(publicRoutes) },
};
export default nextConfig;
