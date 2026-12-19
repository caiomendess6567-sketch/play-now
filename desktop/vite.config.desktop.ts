// Desktop (Windows) build only: the same app, with its server bundled for Node so it runs
// inside the Electron app instead of a hosted Worker. Copied over vite.config.ts in a temporary
// build folder by desktop/scripts/build-windows.sh — the Lovable build never reads this file.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";

export default defineConfig({
  tanstackStart: { server: { entry: "server" } },
  nitro: { preset: "node-server" },
});
