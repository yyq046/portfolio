import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";

const config = JSON.parse(readFileSync("dist/server/wrangler.json", "utf8"));
const db = config.d1_databases?.find((item) => item.binding === "DB");
if (!db?.database_id || db.database_id.startsWith("00000000-")) {
  throw new Error("Configure the real D1 database_id in wrangler.jsonc before deployment.");
}
if (config.vars?.AUTH_PROVIDER !== "cloudflare-access" || config.assets?.run_worker_first !== true) {
  throw new Error("The Cloudflare build must enforce Access for pages and assets.");
}
for (const args of [
  ["d1", "migrations", "apply", "DB", "--remote", "--config", "wrangler.jsonc"],
  ["deploy", "--config", "dist/server/wrangler.json"],
]) {
  const result = spawnSync(process.execPath, ["node_modules/wrangler/bin/wrangler.js", ...args], {
    stdio: "inherit", env: { ...process.env, WRANGLER_SEND_METRICS: "false" },
  });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}
