import test from "node:test";
import assert from "node:assert/strict";
import { checkRequestOrigin } from "../lib/request-origin.mjs";

const browserOrigin = "https://portfolio-example--e.pocketbay.app";
const env = { AUTH_PROVIDER: "pocketbay", POCKETBAY_ALLOWED_ORIGINS: browserOrigin };
const req = (origin, extra = {}) => new Request("http://127.0.0.1:8080/api/import", {
  method: "POST", headers: { Origin: origin, ...extra },
});

test("explicit HTTPS browser origin survives TLS termination", () => {
  assert.doesNotThrow(() => checkRequestOrigin(req(browserOrigin), env));
  assert.doesNotThrow(() => checkRequestOrigin(req("http://127.0.0.1:8080"), {}));
});
test("cross-site writes and spoofed proxy headers remain denied", () => {
  for (const origin of ["https://evil.example", "null", "http://portfolio-example--e.pocketbay.app", browserOrigin + ".evil.example"]) {
    assert.throws(() => checkRequestOrigin(req(origin, { "X-Forwarded-Host": "portfolio-example--e.pocketbay.app", "X-Forwarded-Proto": "https" }), env), /FORBIDDEN/);
  }
});
test("missing or invalid config fails closed and Cloudflare mode stays same-origin", () => {
  for (const config of [{}, { AUTH_PROVIDER: "pocketbay" }, { ...env, AUTH_PROVIDER: "cloudflare-access" }, { ...env, POCKETBAY_ALLOWED_ORIGINS: "*,https://portfolio-example--e.pocketbay.app/path" }]) {
    assert.throws(() => checkRequestOrigin(req(browserOrigin), config), /FORBIDDEN/);
  }
});
