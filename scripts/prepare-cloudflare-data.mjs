import { readFileSync, writeFileSync, chmodSync } from "node:fs";
import { resolve, dirname } from "node:path";

const input = process.argv[2];
if (!input) throw new Error("Usage: node scripts/prepare-cloudflare-data.mjs /absolute/path/live-tables.json");
const source = JSON.parse(readFileSync(input, "utf8"));
const tables = ["categories", "experiences", "media_assets", "profiles", "project_blocks", "projects", "site_settings", "skills", "social_accounts", "social_metrics", "social_posts", "tags"];
const columns = ["id", "data", "status", "sort", "deleted", "updated"];
const quote = (value) => value == null ? "NULL" : typeof value === "number" && Number.isFinite(value) ? String(value) : "'" + String(value).replaceAll("'", "''") + "'";
const lines = ["-- Private content export. Import only into the new, empty D1 database."];
for (const table of tables) {
  if (!Array.isArray(source.tables[table])) throw new Error(`Missing table ${table}`);
  for (const row of source.tables[table]) {
    if (!columns.every((column) => Object.hasOwn(row, column))) throw new Error(`Incomplete row in ${table}`);
    JSON.parse(row.data);
    lines.push(`INSERT INTO ${table} (${columns.join(",")}) VALUES (${columns.map((column) => quote(row[column])).join(",")});`);
  }
}
const output = resolve(dirname(input), "content.sql");
writeFileSync(output, lines.join("\n") + "\n", { mode: 0o600 });
chmodSync(output, 0o600);
console.log(`Prepared ${lines.length - 1} records in ${output}`);
