import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPair, SignJWT, createLocalJWKSet, exportJWK } from "jose";
import { authorizePrivateRequest, verifyAccessIdentity } from "../lib/cloudflare-access.mjs";

const env = { CF_ACCESS_TEAM_DOMAIN: "https://portfolio-test.cloudflareaccess.com", CF_ACCESS_AUD: "portfolio-test", ADMIN_EMAILS: "owner@example.com" };
const { publicKey, privateKey } = await generateKeyPair("RS256");
const jwks = createLocalJWKSet({ keys: [{ ...await exportJWK(publicKey), kid: "test", alg: "RS256" }] });
const token = (claims = {}, options = {}) => new SignJWT({ email: "owner@example.com", ...claims })
  .setProtectedHeader({ alg: "RS256", kid: "test" }).setSubject("test-user")
  .setIssuer(options.issuer || env.CF_ACCESS_TEAM_DOMAIN).setAudience(options.audience || env.CF_ACCESS_AUD)
  .setIssuedAt().setExpirationTime(options.exp || "5m").sign(privateKey);
const request = (jwt, extra = {}) => new Request("https://portfolio.example/admin", {
  headers: { ...(jwt ? { "cf-access-jwt-assertion": jwt } : {}), ...extra },
});

test("verified owner can access the site", async () => {
  const user = await authorizePrivateRequest(request(await token()), env, jwks);
  assert.equal(user.email, "owner@example.com");
});
test("anonymous and forged identity headers cannot grant access", async () => {
  assert.equal(await authorizePrivateRequest(request(null), env, jwks), null);
  assert.equal(await authorizePrivateRequest(request(null, {
    "oai-authenticated-user-id": "fake", "oai-authenticated-user-email": "owner@example.com",
    "cf-access-authenticated-user-email": "owner@example.com",
  }), env, jwks), null);
});
test("other signed-in emails are denied", async () => {
  assert.equal(await authorizePrivateRequest(request(await token({ email: "other@example.com" })), env, jwks), null);
});
test("wrong audience, issuer, expired, and invalid signatures are denied", async () => {
  for (const options of [{ audience: "another-app" }, { issuer: "https://other.cloudflareaccess.com" }, { exp: "-1m" }]) {
    assert.equal(await verifyAccessIdentity(await token({}, options), env, jwks), null);
  }
  const signed = await token();
  const parts = signed.split(".");
  parts[1] = Buffer.from(JSON.stringify({ email: "owner@example.com", sub: "fake" })).toString("base64url");
  assert.equal(await verifyAccessIdentity(parts.join("."), env, jwks), null);
});
test("missing configuration and missing admin allowlist fail closed", async () => {
  await assert.rejects(authorizePrivateRequest(request(await token()), {}, jwks));
  assert.equal(await authorizePrivateRequest(request(await token()), { ...env, ADMIN_EMAILS: "" }, jwks), null);
});
test("token without expiry or email cannot log in", async () => {
  const noExpiry = await new SignJWT({ email: "owner@example.com" }).setProtectedHeader({ alg: "RS256", kid: "test" })
    .setSubject("user").setIssuedAt().setIssuer(env.CF_ACCESS_TEAM_DOMAIN).setAudience(env.CF_ACCESS_AUD).sign(privateKey);
  assert.equal(await verifyAccessIdentity(noExpiry, env, jwks), null);
  assert.equal(await verifyAccessIdentity(await token({ email: null }), env, jwks), null);
});
