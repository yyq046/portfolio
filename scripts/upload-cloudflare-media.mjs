import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";

const input = process.argv[2];
if (!input) throw new Error("Usage: node scripts/upload-cloudflare-media.mjs /absolute/path/r2-manifest.json");
const config = JSON.parse(readFileSync("wrangler.jsonc", "utf8"));
const bucket = config.r2_buckets.find((item) => item.binding === "BUCKET").bucket_name;
const assets = JSON.parse(readFileSync(input, "utf8"));
// Check the full backup before uploading any object. Run only for a new bucket.
for (const item of assets) {
  if (!/^media\/[a-zA-Z0-9.-]+$/.test(item.key)) throw new Error("Invalid object key");
  const file = readFileSync(item.file);
  if (file.length !== item.size || createHash("sha256").update(file).digest("hex") !== item.sha256) {
    throw new Error(`Checksum mismatch: ${item.key}`);
  }
}
for (const [i, item] of assets.entries()) {
  console.log(`Uploading ${i + 1}/${assets.length}: ${item.key}`);
  const result = spawnSync(process.execPath, ["node_modules/wrangler/bin/wrangler.js", "r2", "object", "put",
    `${bucket}/${item.key}`, "--file", item.file, "--content-type", item.contentType, "--remote"], { stdio: "inherit" });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}
