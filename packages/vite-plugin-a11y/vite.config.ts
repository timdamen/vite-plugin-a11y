import { defineConfig } from "vite-plus";

export default defineConfig({
  pack: [
    // The Vite plugin (Node).
    {
      entry: { index: "src/index.ts" },
      platform: "node",
      dts: true,
      exports: true,
    },
    // The in-page runtime (browser). axe-core is bundled in, so the consuming
    // app needs no dependency pre-bundling and no direct axe-core dependency.
    {
      entry: { runtime: "src/runtime/index.ts" },
      platform: "browser",
      clean: false,
      dts: false,
      fixedExtension: true,
      minify: true,
      deps: { alwaysBundle: ["axe-core"], onlyBundle: ["axe-core"] },
    },
  ],
  test: {
    include: ["tests/**/*.test.ts"],
  },
});
