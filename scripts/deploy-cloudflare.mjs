import { spawnSync } from "node:child_process";
import { verifyCloudflareConfig } from "./verify-cloudflare-config.mjs";

const args = process.argv.slice(2);
if (args.some((arg) => arg !== "--dry-run")) {
  throw new Error("Only --dry-run is supported.");
}
// Fail before any remote operation if the build points at duplicate/wrong bindings.
verifyCloudflareConfig();
const commands = args.includes("--dry-run") ? [
  ["deploy", "--dry-run", "--config", "dist/server/wrangler.json"],
] : [
  ["d1", "migrations", "apply", "DB", "--remote", "--config", "wrangler.jsonc"],
  ["deploy", "--config", "dist/server/wrangler.json"],
];
for (const args of commands) {
  const result = spawnSync(process.execPath, ["node_modules/wrangler/bin/wrangler.js", ...args], {
    stdio: "inherit", env: { ...process.env, WRANGLER_SEND_METRICS: "false" },
  });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}
