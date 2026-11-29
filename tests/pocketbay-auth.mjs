import test from "node:test";
import assert from "node:assert/strict";
import { pocketBayIdentity, pocketBayAdmin, pocketBayAccessResponse } from "../lib/pocketbay-auth.mjs";

const env = { AUTH_PROVIDER: "pocketbay", POCKETBAY_ADMIN_ID: "usr_owner" };
const headers = (id = "usr_owner") => new Headers({
  "x-pocketbay-user": id, "x-pocketbay-auth": "gateway-assertion",
  "x-pocketbay-name": encodeURIComponent("罗晓彤"),
});

test("PocketBay identity is opt-in and requires gateway identity headers", () => {
  assert.equal(pocketBayIdentity(headers(), { AUTH_PROVIDER: "cloudflare-access" }), null);
  assert.equal(pocketBayIdentity(new Headers({ "x-pocketbay-user": "usr_owner" }), env), null);
  assert.equal(pocketBayIdentity(new Headers({ "oai-authenticated-user-id": "usr_owner", "oai-authenticated-user-email": "owner@example.com" }), env), null);
});
test("only the explicitly bound subject is administrator", () => {
  const owner = pocketBayIdentity(headers(), env);
  assert.equal(owner.displayName, "罗晓彤");
  assert.equal(owner.email, "");
  assert.equal(pocketBayAdmin(owner, env), true);
  assert.equal(pocketBayAdmin(pocketBayIdentity(headers("usr_other"), env), env), false);
  assert.equal(pocketBayAdmin(owner, { AUTH_PROVIDER: "pocketbay" }), false);
  assert.equal(pocketBayAdmin(null, env), false);
});
test("anonymous and unbound visitors receive private access responses", async () => {
  const anonymous = pocketBayAccessResponse(null, env);
  assert.equal(anonymous.status, 401);
  const unbound = pocketBayAccessResponse(pocketBayIdentity(headers(), env), { AUTH_PROVIDER: "pocketbay" });
  assert.equal(unbound.status, 403);
  assert.match(unbound.headers.get("Cache-Control"), /no-store/);
  assert.match(await unbound.text(), /usr_owner/);
  const denied = pocketBayAccessResponse(pocketBayIdentity(headers("usr_other"), env), env);
  assert.equal(denied.status, 403);
  assert.doesNotMatch(await denied.text(), /usr_owner/);
});
test("malformed names do not bypass administrator binding", () => {
  const values = headers("usr_other"); values.set("x-pocketbay-name", "%broken");
  const user = pocketBayIdentity(values, env);
  assert.equal(user.displayName, "usr_other");
  assert.equal(pocketBayAdmin(user, env), false);
});
