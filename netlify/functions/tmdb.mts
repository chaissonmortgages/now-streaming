// Proxy for The Movie Database (TMDB) so the API key never reaches the browser.
// Set TMDB_TOKEN in Netlify env vars: either the v4 "API Read Access Token"
// (long string starting with eyJ) or the shorter v3 "API Key". Both work.
import type { Config, Context } from "@netlify/functions"

// Only these TMDB endpoints can be called through the proxy.
const ALLOWED = [
  /^discover\/(movie|tv)$/,
  /^trending\/(movie|tv)\/(day|week)$/,
  /^(movie|tv)\/\d+$/,
  /^(movie|tv)\/\d+\/watch\/providers$/,
  /^watch\/providers\/(movie|tv)$/,
  /^genre\/(movie|tv)\/list$/,
  /^search\/(movie|tv)$/,
]

export default async (req: Request, context: Context) => {
  const token = Netlify.env.get("TMDB_TOKEN")
  if (!token) {
    return Response.json({ error: "no_key" }, { status: 503 })
  }

  const url = new URL(req.url)
  const path = (context.params["0"] ?? url.pathname.replace(/^\/api\/tmdb\//, "")).replace(/^\/+|\/+$/g, "")
  if (!ALLOWED.some((re) => re.test(path))) {
    return Response.json({ error: "not_allowed" }, { status: 400 })
  }

  const target = new URL(`https://api.themoviedb.org/3/${path}`)
  url.searchParams.forEach((v, k) => {
    if (k !== "api_key") target.searchParams.set(k, v)
  })

  const headers: Record<string, string> = { accept: "application/json" }
  if (token.startsWith("eyJ")) {
    headers.authorization = `Bearer ${token}`
  } else {
    target.searchParams.set("api_key", token)
  }

  const res = await fetch(target, { headers })
  const body = await res.text()

  // Search changes with every keystroke, so cache it briefly. Everything else
  // can sit at Netlify's edge for a few hours, which keeps the app fast.
  const edgeSeconds = path.startsWith("search/") ? 300 : 6 * 3600
  return new Response(body, {
    status: res.status,
    headers: {
      "content-type": "application/json",
      "cache-control": "public, max-age=600",
      "netlify-cdn-cache-control": res.ok
        ? `public, durable, s-maxage=${edgeSeconds}, stale-while-revalidate=86400`
        : "no-store",
    },
  })
}

export const config: Config = {
  path: "/api/tmdb/*",
}
