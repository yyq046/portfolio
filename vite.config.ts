import vinext from "vinext";
import { defineConfig } from "vite";
import { readExecutionProfile } from "./scripts/execution-profile.mjs";
import { configureToolEnvironment } from "./scripts/tool-environment.mjs";
import { sites } from "./scripts/vite/sites-vite-plugin";
import { connectorPreview } from "./scripts/vite/connector-preview-plugin.mjs";

// macOS Seatbelt blocks FSEvents, so Codex previews need polling for HMR.
const isCodexSeatbeltSandbox = process.env.CODEX_SANDBOX === "seatbelt";
const managedLinux = readExecutionProfile() === "managed-linux";

export default defineConfig(async ({ command }) => {
  configureToolEnvironment(process.cwd());

  // Direct Vite/vinext builds must use the same production configuration as CI.
  if (command === "build") {
    return (await import("./vite.cloudflare.config")).default;
  }

  // Wrangler snapshots its log path while the Cloudflare plugin is imported.
  const { cloudflare } = await import("@cloudflare/vite-plugin");

  return {
    server: {
      ...(managedLinux
        ? { host: "0.0.0.0", allowedHosts: ["terminal.local"] }
        : {}),
      ...(isCodexSeatbeltSandbox
        ? { watch: { useFsEvents: false, usePolling: true } }
        : {}),
    },
    plugins: [
      vinext(),
      sites({ mockAuth: !managedLinux }),
      connectorPreview(),
      cloudflare({
        configPath: "wrangler.jsonc",
        viteEnvironment: { name: "rsc", childEnvironments: ["ssr"] },
        inspectorPort: false,
        // Keep local preview authentication, but inherit DB/R2 only from Wrangler.
        // Mutate in place: returning arrays would concatenate them during merging.
        config(config) {
          config.main = "./worker/index.ts";
          delete config.vars.AUTH_PROVIDER;
          config.services = [
            ...(config.services ?? []).filter((service) => service.binding !== "CONNECTORS"),
            {
              binding: "CONNECTORS",
              service: "sites-connector-preview",
              entrypoint: "ConnectorPreview",
            },
          ];
        },
        auxiliaryWorkers: [
          {
            config: {
              name: "sites-connector-preview",
              main: "./scripts/connector-preview/worker.mjs",
              compatibility_date: "2026-05-15",
            },
          },
        ],
      }),
    ],
  };
});
