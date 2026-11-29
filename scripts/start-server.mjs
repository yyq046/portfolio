import "./sites-env.mjs";
import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";

// Hosting platforms choose the public port; retain Wrangler's local default.
const port = process.env.PORT ?? "8787";
if (!/^\d+$/.test(port) || Number(port) < 1 || Number(port) > 65535) {
  throw new Error("PORT must be an integer between 1 and 65535.");
}

const pocketBay = Boolean(process.env.POCKETBAY_DATA_DIR);
const statePath = pocketBay ? path.join(process.env.POCKETBAY_DATA_DIR, "wrangler") : ".wrangler/state";
const bindings = pocketBay ? ["--var", "AUTH_PROVIDER:pocketbay"] : [];
// A runtime setting takes precedence over the deployment's Wrangler binding.
// An explicitly empty value revokes the binding; an absent value preserves it.
for (const name of ["POCKETBAY_ADMIN_ID", "POCKETBAY_ALLOWED_ORIGINS"]) {
  if (pocketBay && process.env[name] !== undefined) {
    bindings.push("--var", `${name}:${process.env[name]}`);
  }
}
const wrangler = fileURLToPath(new URL("../node_modules/wrangler/bin/wrangler.js", import.meta.url));

if (pocketBay) {
  // Apply only pending migrations to this app's persistent local database.
  // The remote Cloudflare database is never touched by this startup path.
  const migration = spawnSync(process.execPath, [wrangler,
    "d1", "migrations", "apply", "DB", "--local",
    "--config", "wrangler.jsonc", "--persist-to", statePath,
  ], { stdio: ["ignore", "inherit", "inherit"] });
  if (migration.error) throw migration.error;
  if (migration.status !== 0) process.exit(migration.status ?? 1);
}

const child = spawn(process.execPath, [
  wrangler,
  "dev",
  "--config", "dist/server/wrangler.json",
  "--local",
  "--persist-to", statePath,
  "--ip", "0.0.0.0",
  "--port", String(Number(port)),
  "--inspector-port", "0",
  ...bindings,
], { stdio: "inherit" });

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => child.kill(signal));
}
child.once("error", (error) => {
  console.error(error.message);
  process.exitCode = 1;
});
child.once("exit", (code, signal) => {
  process.exitCode = code ?? (signal === "SIGINT" ? 130 : signal === "SIGTERM" ? 143 : 1);
});
