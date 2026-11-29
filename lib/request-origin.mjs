// PocketBay terminates TLS before forwarding to the local Worker runtime.
// Accept only explicitly configured browser origins; never infer trust from
// client-supplied forwarded headers. Authentication is still checked separately.
export function checkRequestOrigin(request, env = {}) {
  const origin = request.headers.get("origin");
  if (!origin || origin === new URL(request.url).origin) return;
  if (env.AUTH_PROVIDER === "pocketbay") {
    const allowed = String(env.POCKETBAY_ALLOWED_ORIGINS || "").split(",");
    for (const entry of allowed) {
      const value = entry.trim();
      try {
        const url = new URL(value);
        if (url.protocol === "https:" && url.origin === value && origin === value) return;
      } catch { /* Invalid configuration grants no additional origin. */ }
    }
  }
  throw new Error("FORBIDDEN");
}
