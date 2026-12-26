interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> };
  BACKEND_ORIGIN?: string;
}

const RETRY_DELAYS_MS = [1000, 2000, 4000] as const;
// Deduplicate simultaneous identical in-flight verification requests inside this isolate.
// Durable traffic controls belong at the edge/backend limiter, not in a per-isolate queue
// that makes unrelated customers wait behind one another.
const inFlightVerifications = new Map<string, Promise<Response>>();

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const API_SECURITY_HEADERS: Record<string, string> = {
  "x-content-type-options": "nosniff",
  "referrer-policy": "strict-origin-when-cross-origin",
  "permissions-policy": "camera=(), microphone=(), geolocation=()",
};

function withSecurityHeaders(response: Response, forceNoStore = false): Response {
  const nextHeaders = new Headers(response.headers);
  for (const [k, v] of Object.entries(API_SECURITY_HEADERS)) {
    if (!nextHeaders.has(k)) nextHeaders.set(k, v);
  }
  if (forceNoStore) {
    nextHeaders.set("cache-control", "no-store");
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers: nextHeaders,
  });
}

function jsonError(message: string, status: number, extraHeaders: Record<string, string> = {}): Response {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      ...API_SECURITY_HEADERS,
      ...extraHeaders,
    },
  });
}

function isRetryableStatus(status: number): boolean {
  return status === 429 || status === 500 || status === 502 || status === 503 || status === 504;
}

async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function fetchWithRetry(
  url: string,
  method: string,
  headers: Headers,
  bodyBuffer: ArrayBuffer | undefined,
  retrySafe: boolean,
): Promise<Response> {
  let lastStatus = 503;
  const maxAttempts = retrySafe ? RETRY_DELAYS_MS.length + 1 : 1;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      const upstreamRequest = new Request(url, {
        method,
        headers: new Headers(headers),
        body: method === "GET" || method === "HEAD" ? undefined : bodyBuffer?.slice(0),
        redirect: "manual",
      });

      const response = await fetch(upstreamRequest);
      // Never replay a mutation unless the endpoint explicitly guarantees idempotency.
      // Preserve the backend's original HTTP status and message for all non-idempotent calls.
      if (!retrySafe || !isRetryableStatus(response.status)) {
        return response;
      }

      lastStatus = response.status;
      if (attempt === maxAttempts - 1) {
        return jsonError("SmartVarfy API is temporarily unavailable. Please try again shortly.", lastStatus, { "x-sv-retries-exhausted": "1" });
      }
    } catch {
      lastStatus = 503;
      if (!retrySafe) {
        return jsonError("Could not connect to the SmartVarfy API. Please try again shortly.", 503, { "x-sv-retries-exhausted": "1" });
      }
      if (attempt === maxAttempts - 1) {
        return jsonError("SmartVarfy API is temporarily unavailable. Please try again shortly.", 503, { "x-sv-retries-exhausted": "1" });
      }
    }

    if (attempt < RETRY_DELAYS_MS.length) {
      await sleep(RETRY_DELAYS_MS[attempt]);
    }
  }

  return jsonError("SmartVarfy API is temporarily unavailable. Please try again shortly.", lastStatus, { "x-sv-retries-exhausted": "1" });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const incoming = new URL(request.url);

    // Route only API requests to the existing backend; static pages remain on Cloudflare.
    if (incoming.pathname === "/api" || incoming.pathname.startsWith("/api/")) {
      if (!env.BACKEND_ORIGIN) {
        return jsonError("SmartVarfy API origin is not configured in Cloudflare.", 503, {
          "x-sv-config-error": "1",
          "x-sv-retries-exhausted": "1",
        });
      }

      let origin: URL;
      try {
        origin = new URL(env.BACKEND_ORIGIN);
      } catch {
        return jsonError("SmartVarfy API origin is incorrectly configured.", 500, {
          "x-sv-config-error": "1",
          "x-sv-retries-exhausted": "1",
        });
      }

      if (
        origin.protocol !== "https:" ||
        origin.username ||
        origin.password ||
        (origin.pathname !== "/" && origin.pathname !== "") ||
        origin.search ||
        origin.hash
      ) {
        return jsonError("BACKEND_ORIGIN must be an HTTPS origin only.", 500, {
          "x-sv-config-error": "1",
          "x-sv-retries-exhausted": "1",
        });
      }

      const target = new URL(incoming.pathname + incoming.search, origin.origin);
      const headers = new Headers(request.headers);

      // The API is now reached through the same-origin Cloudflare frontend.
      // Present the configured backend origin to its existing strict CORS allowlist.
      // Keep cookies, Authorization, X-Requested-With, method, query, and body intact.
      headers.set("Origin", origin.origin);
      headers.set("X-Forwarded-Host", incoming.host);
      headers.set("X-Forwarded-Proto", incoming.protocol.slice(0, -1));
      const clientIp = request.headers.get("cf-connecting-ip");
      if (clientIp) {
        headers.set("X-Forwarded-For", clientIp);
      }

      const isHealth = incoming.pathname === "/api/health";
      const isWebhook = incoming.pathname.startsWith("/api/webhooks/");
      const isAuth = incoming.pathname.startsWith("/api/auth/");
      const isPublicServices = incoming.pathname === "/api/services" || incoming.pathname === "/api/theme";
      const isPrivateApi =
        incoming.pathname.startsWith("/api/customer") ||
        incoming.pathname.startsWith("/api/admin") ||
        incoming.pathname.startsWith("/api/auth");
      const method = request.method.toUpperCase();
      const isVtuPurchase = method === "POST" && incoming.pathname === "/api/customer/vtu/purchase";
      // Never delay health probes, Paystack webhooks, login/session routes, service/theme reads, or VTU purchases.
      // Buffer body bytes so Cloudflare Worker subrequests never fail on consumed/chunked streams
      // while preserving exact raw bytes for Paystack HMAC webhook signature checks.
      if (isHealth || isWebhook || isAuth || isPublicServices || isVtuPurchase) {
        const directBody =
          method === "GET" || method === "HEAD" ? undefined : await request.arrayBuffer();
        const directRequest = new Request(target.toString(), {
          method,
          headers,
          body: directBody,
          redirect: "manual",
        });
        try {
          const upstreamRes = await fetch(directRequest);
          // Convert bare non-JSON proxy errors into structured JSON so the frontend shows an accurate message.
          const ct = (upstreamRes.headers.get("content-type") || "").toLowerCase();
          if (upstreamRes.status >= 500 && !ct.includes("application/json")) {
            return jsonError(
              isVtuPurchase
                ? "The purchase service connection was interrupted. Please check Virtual Purchases history before retrying so you do not submit a duplicate order."
                : "SmartVarfy API is temporarily unavailable. Please try again in a few seconds.",
              upstreamRes.status,
              { "x-sv-retries-exhausted": "1", "x-sv-proxy-error": "1" },
            );
          }
          return withSecurityHeaders(upstreamRes, isPrivateApi);
        } catch {
          return jsonError(
            isVtuPurchase
              ? "Could not reach the purchase service. Please check Virtual Purchases history before retrying."
              : "Could not connect to the SmartVarfy API. Please try again shortly.",
            503,
            { "x-sv-retries-exhausted": "1", "x-sv-proxy-error": "1" },
          );
        }
      }

      // Buffer body once so retries can safely replay the exact request (including idempotencyKey)
      const bodyBuffer =
        method === "GET" || method === "HEAD" ? undefined : await request.arrayBuffer();

      const isVerificationPost =
        method === "POST" && incoming.pathname === "/api/customer/verifications" && bodyBuffer;
      let hasVerificationIdempotencyKey = false;
      if (isVerificationPost && bodyBuffer) {
        try {
          const parsedBody = JSON.parse(new TextDecoder().decode(bodyBuffer)) as { idempotencyKey?: unknown };
          hasVerificationIdempotencyKey =
            typeof parsedBody.idempotencyKey === "string" && parsedBody.idempotencyKey.trim().length >= 8;
        } catch {
          hasVerificationIdempotencyKey = false;
        }
      }
      // GET/HEAD are safe to retry. Verification POST is retryable only with the server's
      // required idempotency key. All other mutations are single-attempt to prevent duplicate
      // wallet, payment, admin, and provider actions when an upstream response is lost.
      const retrySafe =
        method === "GET" ||
        method === "HEAD" ||
        (Boolean(isVerificationPost) && hasVerificationIdempotencyKey);

      const executeUpstream = () =>
        fetchWithRetry(target.toString(), method, headers, bodyBuffer, retrySafe);

      // Collapse simultaneous duplicate verification POSTs inside the same isolate
      if (isVerificationPost) {
        const authFingerprint = headers.get("authorization") || headers.get("cookie") || "anon";
        const bodyText = new TextDecoder().decode(bodyBuffer);
        const dedupeKey = await sha256Hex(`${authFingerprint}::${bodyText}`);

        const existing = inFlightVerifications.get(dedupeKey);
        if (existing) {
          const shared = await existing;
          return shared.clone();
        }

        const promise = executeUpstream();
        inFlightVerifications.set(dedupeKey, promise);
        try {
          const response = await promise;
          return response.clone();
        } finally {
          inFlightVerifications.delete(dedupeKey);
        }
      }

      const finalRes = await executeUpstream();
      return withSecurityHeaders(finalRes, isPrivateApi);
    }

    return env.ASSETS.fetch(request);
  },
};
