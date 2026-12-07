import { fileURLToPath } from "node:url";
import vue from "@vitejs/plugin-vue";
import unocss from "unocss/vite";
import { defineConfig } from "vite-plus";

// Must match DEVTOOLS_UI_BASE in packages/vite-plugin-a11y/src/shared/constants.ts
const base = "/__vite-a11y/";

export default defineConfig({
  base,
  plugins: [vue(), unocss()],
  build: {
    // Shipped inside the published plugin package.
    outDir: fileURLToPath(new URL("../vite-plugin-a11y/dist-client", import.meta.url)),
    emptyOutDir: true,
    chunkSizeWarningLimit: 1000,
  },
  server: {
    // When proxied through a playground (VITE_A11Y_CLIENT_DEV_URL), HMR still
    // connects straight to this dev server.
    hmr: { protocol: "ws", host: "localhost", port: 3030, clientPort: 3030 },
  },
});
