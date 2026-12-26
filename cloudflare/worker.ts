interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> };
  BACKEND_ORIGIN?: string;
}

const HIGH_TRAFFIC_MESSAGE = "High traffic, please try again in a few seconds";
const RETRY_DELAYS_MS = [1000, 2000, 4000] as const;
const MAX_REQUESTS_PER_MINUTE = 10;
const THROTTLE_WINDOW_MS = 60_000;
const MAX_QUEUE_SIZE = 50;

interface QueueJob<T> {
  run: () => Promise<T>;
  resolve: (value: T) => void;
  reject: (reason?: unknown) => void;
}

// Per-isolate in-memory sliding-window throttle (max 10 upstream calls / minute)
const requestTimestamps: number[] = [];
const pendingQueue: Array<QueueJob<Response>> = [];
let drainingQueue = false;

// Deduplicate simultaneous identical in-flight verification requests inside this isolate
const inFlightVerifications = new Map<string, Promise<Response>>();

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function pruneWindow(now: number): void {
  while (requestTimestamps.length > 0 && now - requestTimestamps[0] >= THROTTLE_WINDOW_MS) {
    requestTimestamps.shift();
  }
}

function drainQueue(): void {
  if (drainingQueue) return;
  drainingQueue = true;

  const step = async (): Promise<void> => {
    while (pendingQueue.length > 0) {
      const now = Date.now();
      pruneWindow(now);

      if (requestTimestamps.length >= MAX_REQUESTS_PER_MINUTE) {
        const waitMs = Math.max(50, THROTTLE_WINDOW_MS - (now - requestTimestamps[0]) + 25);
        await sleep(waitMs);
        continue;
      }

      const job = pendingQueue.shift();
      if (!job) break;
      requestTimestamps.push(Date.now());
      // Run upstream call without blocking the next slot once dispatched inside the window
      job.run().then(job.resolve, job.reject);
    }
    drainingQueue = false;
  };

  void step();
}

function enqueueThrottled(run: () => Promise<Response>): Promise<Response> {
  const now = Date.now();
  pruneWindow(now);

  if (requestTimestamps.length < MAX_REQUESTS_PER_MINUTE && pendingQueue.length === 0) {
    requestTimestamps.push(now);
    return run();
  }

  if (pendingQueue.length >= MAX_QUEUE_SIZE) {
    return Promise.resolve(jsonError(HIGH_TRAFFIC_MESSAGE, 429, { "x-sv-retries-exhausted": "1" }));
  }

  return new Promise<Response>((resolve, reject) => {
    pendingQueue.push({ run, resolve, reject });
    drainQueue();
  });
}

function jsonError(message: string, status: number, extraHeaders: Record<string, string> = {}): Response {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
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
      const isPublicServices = incoming.pathname === "/api/services";
      const method = request.method.toUpperCase();
      const isVtuPurchase = method === "POST" && incoming.pathname === "/api/customer/vtu/purchase";
      const isThrottledVerification =
        (method === "POST" && incoming.pathname === "/api/customer/verifications") ||
        incoming.pathname.startsWith("/api/v1/");

      // Never throttle or delay health probes, Paystack webhooks, login/session routes, service catalog reads, or VTU purchases.
      // Never auto-retry VTU purchase POSTs to prevent duplicate upstream orders.
      if (isHealth || isWebhook || isAuth || isPublicServices || isVtuPurchase) {
        const directRequest = new Request(target.toString(), {
          method,
          headers,
          body: method === "GET" || method === "HEAD" ? undefined : request.body,
          redirect: "manual",
        });
        return fetch(directRequest);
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
        isThrottledVerification
          ? enqueueThrottled(() => fetchWithRetry(target.toString(), method, headers, bodyBuffer, retrySafe))
          : fetchWithRetry(target.toString(), method, headers, bodyBuffer, retrySafe);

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

      return executeUpstream();
    }

    return env.ASSETS.fetch(request);
  },
};
