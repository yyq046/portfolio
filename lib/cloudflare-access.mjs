import { createRemoteJWKSet, jwtVerify } from "jose";

const keySets = new Map();

export function accessSettings(env) {
  const issuer = String(env.CF_ACCESS_TEAM_DOMAIN || "").replace(/\/$/, "");
  const audience = String(env.CF_ACCESS_AUD || "").trim();
  if (!/^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/.test(issuer) || !audience) {
    throw new Error("Cloudflare Access is not configured");
  }
  return { issuer, audience };
}

export async function verifyAccessIdentity(token, env, keySet = undefined) {
  const { issuer, audience } = accessSettings(env);
  if (!token) return null;
  if (!keySet) {
    if (!keySets.has(issuer)) {
      keySets.set(issuer, createRemoteJWKSet(new URL(`${issuer}/cdn-cgi/access/certs`)));
    }
    keySet = keySets.get(issuer);
  }
  try {
    const { payload } = await jwtVerify(token, keySet, {
      issuer, audience, algorithms: ["RS256"],
      requiredClaims: ["exp", "iat", "sub", "email"],
    });
    if (typeof payload.email !== "string" || typeof payload.sub !== "string") return null;
    return {
      userId: payload.sub,
      email: payload.email.toLowerCase(),
      fullName: typeof payload.name === "string" ? payload.name : null,
      displayName: typeof payload.name === "string" ? payload.name : payload.email,
    };
  } catch {
    return null;
  }
}

export function allowedEmail(email, env) {
  return String(env.ADMIN_EMAILS || "").split(",")
    .map((value) => value.trim().toLowerCase()).filter(Boolean)
    .includes(email.toLowerCase());
}

export async function authorizePrivateRequest(request, env, keySet = undefined) {
  const user = await verifyAccessIdentity(request.headers.get("cf-access-jwt-assertion"), env, keySet);
  return user && allowedEmail(user.email, env) ? user : null;
}
