interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> };
  BACKEND_ORIGIN?: string;
}

function jsonError(message: string, status: number): Response {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const incoming = new URL(request.url);

    // Route only API requests to the existing backend; static pages remain on Cloudflare.
    if (incoming.pathname === "/api" || incoming.pathname.startsWith("/api/")) {
      if (!env.BACKEND_ORIGIN) {
        return jsonError("Smart Verify API origin is not configured in Cloudflare.", 503);
      }

      let origin: URL;
      try {
        origin = new URL(env.BACKEND_ORIGIN);
      } catch {
        return jsonError("Smart Verify API origin is incorrectly configured.", 500);
      }

      if (
        origin.protocol !== "https:" ||
        origin.username ||
        origin.password ||
        (origin.pathname !== "/" && origin.pathname !== "") ||
        origin.search ||
        origin.hash
      ) {
        return jsonError("BACKEND_ORIGIN must be an HTTPS origin only.", 500);
      }

      const target = new URL(incoming.pathname + incoming.search, origin.origin);
      const headers = new Headers(request.headers);

      // The API is now reached through the same-origin Cloudflare frontend.
      // Present the configured backend origin to its existing strict CORS allowlist.
      // Keep cookies, Authorization, X-Requested-With, method, query, and body intact.
      headers.set("Origin", origin.origin);
      headers.set("X-Forwarded-Host", incoming.host);
      headers.set("X-Forwarded-Proto", incoming.protocol.slice(0, -1));

      const upstreamRequest = new Request(target.toString(), {
        method: request.method,
        headers,
        body: request.method === "GET" || request.method === "HEAD" ? undefined : request.body,
        redirect: "manual",
      });

      return fetch(upstreamRequest);
    }

    return env.ASSETS.fetch(request);
  },
};
