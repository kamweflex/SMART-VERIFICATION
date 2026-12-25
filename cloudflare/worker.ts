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
      return fetch(new Request(target.toString(), request));
    }

    return env.ASSETS.fetch(request);
  },
};
