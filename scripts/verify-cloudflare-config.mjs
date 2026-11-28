import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { unstable_readConfig } from "wrangler";

const projectRoot = fileURLToPath(new URL("../", import.meta.url));
const sourcePath = path.join(projectRoot, "wrangler.jsonc");
const generatedPath = path.join(projectRoot, "dist/server/wrangler.json");
const redirectPath = path.join(projectRoot, ".wrangler/deploy/config.json");

export function verifyCloudflareConfig(deploymentPath = generatedPath) {
  // Use Wrangler's own JSONC parser and unique-binding validation. Do not follow
  // the build redirect when reading the source we compare the output against.
  const options = { useRedirectIfAvailable: false };
  const source = unstable_readConfig({ config: sourcePath }, options);
  const generated = unstable_readConfig({ config: deploymentPath }, options);

  for (const [field, binding, identityFields] of [
    ["d1_databases", "DB", ["database_name", "database_id"]],
    ["r2_buckets", "BUCKET", ["bucket_name"]],
  ]) {
    const expected = source[field].filter((item) => item.binding === binding);
    const actual = generated[field].filter((item) => item.binding === binding);
    assert.equal(expected.length, 1, `Source must define ${binding} exactly once.`);
    assert.equal(actual.length, 1, `Build must define ${binding} exactly once.`);
    for (const key of identityFields) {
      assert.ok(expected[0][key], `${binding}.${key} must be configured.`);
      assert.equal(actual[0][key], expected[0][key], `Build changed ${binding}.${key}.`);
    }
  }

  const db = generated.d1_databases.find((item) => item.binding === "DB");
  assert.ok(!db.database_id.startsWith("00000000-"), "Replace the placeholder D1 ID in wrangler.jsonc.");
  assert.equal(generated.name, source.name, "Build changed the Worker name.");
  assert.equal(generated.account_id, source.account_id, "Build changed the Cloudflare account.");
  assert.equal(generated.vars.AUTH_PROVIDER, "cloudflare-access", "Build must retain Access authentication.");
  assert.equal(generated.assets?.run_worker_first, true, "Build must protect static assets with Access.");

  const redirect = JSON.parse(readFileSync(redirectPath, "utf8"));
  assert.equal(path.resolve(path.dirname(redirectPath), redirect.configPath), path.resolve(deploymentPath),
    "Wrangler redirect must point to the verified deployment configuration.");
  return generated;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  verifyCloudflareConfig();
  console.log("Wrangler configuration verified: DB × 1, BUCKET × 1; resource identities and deployment redirect preserved.");
}
