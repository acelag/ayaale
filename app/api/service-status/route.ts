import { session } from "../../gate";
import { branch, repository } from "../../super-admin/repository";

async function github() {
  const signal = AbortSignal.timeout(12000);
  const start = Date.now();
  try {
    const response = await fetch(
      `https://api.github.com/repos/${repository}/commits/${encodeURIComponent(branch)}`,
      {
        headers: { "User-Agent": "Ayaale-service-monitor", Accept: "application/vnd.github+json" },
        signal,
        redirect: "error",
        cache: "no-store",
      },
    );
    if (
      response.status === 429 ||
      (response.headers.get("x-ratelimit-remaining") === "0" && !response.ok)
    )
      return { label: "Rate limited", detail: "GitHub API limit reached" };
    if (!response.ok)
      return {
        label: "Check failed",
        detail:
          response.status === 404 ? "Repository or branch unavailable" : "HTTP " + response.status,
      };
    const data = await response.json();
    if (typeof data?.sha !== "string" || !/^[a-f0-9]{40}$/.test(data.sha))
      return { label: "Check failed", detail: "Unexpected response" };
    return {
      label: "Healthy",
      detail: "Latest commit " + data.sha.slice(0, 7),
      ms: Date.now() - start,
    };
  } catch {
    return signal.aborted
      ? { label: "Timed out", detail: "No response within 12 seconds" }
      : { label: "Unreachable", detail: "Connection failed" };
  }
}
async function probe(service: "render" | "supabase") {
  const started = Date.now();
  const database = service === "supabase";
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  const headers = new Headers();
  if (database) {
    if (!url || !key) return { label: "Not configured", detail: "Missing database configuration." };
    headers.set("apikey", key);
    if (key.startsWith("eyJ")) headers.set("Authorization", "Bearer " + key);
  }
  const signal = AbortSignal.timeout(12000);
  try {
    const response = await fetch(
      database
        ? url + "/rest/v1/ayaale_access_settings?select=id&id=eq.1"
        : "https://ayaale.onrender.com/api/health",
      { headers, signal, cache: "no-store", redirect: "error" },
    );
    if (!response.ok) return { label: "Check failed", detail: "HTTP " + response.status };
    const data = await response.json().catch(() => null);
    if (!(database ? Array.isArray(data) && data[0]?.id === 1 : data?.status === "ok"))
      return { label: "Check failed", detail: "Unexpected response" };
    return {
      label: "Healthy",
      detail: database ? "Database read succeeded" : "Health check passed",
      ms: Date.now() - started,
    };
  } catch {
    return signal.aborted
      ? { label: "Timed out", detail: "No response within 12 seconds" }
      : { label: "Unreachable", detail: "Connection failed" };
  }
}
export async function GET(request: Request) {
  const headers = { "Cache-Control": "private, no-store" };
  if (!(await session("super"))) return new Response(null, { status: 403, headers });
  const service = new URL(request.url).searchParams.get("service");
  if (service === "github")
    return Response.json({ ...(await github()), checked: Date.now() }, { headers });
  if (service !== "render" && service !== "supabase")
    return new Response(null, { status: 400, headers });
  return Response.json({ ...(await probe(service)), checked: Date.now() }, { headers });
}
