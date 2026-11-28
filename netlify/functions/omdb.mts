// Proxy for OMDb, which supplies Rotten Tomatoes, IMDb and Metacritic scores.
// Set OMDB_KEY in Netlify env vars (free key from omdbapi.com).
import type { Config } from "@netlify/functions"

export default async (req: Request) => {
  const key = Netlify.env.get("OMDB_KEY")
  if (!key) {
    return Response.json({ error: "no_key" }, { status: 503 })
  }

  const id = new URL(req.url).searchParams.get("i") || ""
  if (!/^tt\d{5,10}$/.test(id)) {
    return Response.json({ error: "bad_id" }, { status: 400 })
  }

  const res = await fetch(`https://www.omdbapi.com/?i=${id}&apikey=${encodeURIComponent(key)}`)
  const body = await res.text()

  // Scores move slowly, so cache for a day. This also keeps us well under
  // the free plan's 1,000 lookups a day.
  return new Response(body, {
    status: res.status,
    headers: {
      "content-type": "application/json",
      "cache-control": "public, max-age=3600",
      "netlify-cdn-cache-control": res.ok
        ? "public, durable, s-maxage=86400, stale-while-revalidate=604800"
        : "no-store",
    },
  })
}

export const config: Config = {
  path: "/api/omdb",
}
