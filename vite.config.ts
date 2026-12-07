import { defineConfig } from "vite-plus";

export default defineConfig({
  staged: {
    "*": "vp check --fix",
  },
  fmt: {
    ignorePatterns: ["**/dist/**", "**/dist-client/**", "pnpm-lock.yaml", "CHANGELOG.md"],
  },
  lint: {
    plugins: ["typescript", "unicorn", "oxc", "import", "vue"],
    categories: {
      correctness: "error",
      suspicious: "error",
      perf: "error",
    },
    env: {
      browser: true,
      node: true,
    },
    ignorePatterns: ["**/dist/**", "**/dist-client/**"],
    options: {
      typeAware: true,
      typeCheck: true,
    },
    jsPlugins: [{ name: "vite-plus", specifier: "vite-plus/oxlint-plugin" }],
    rules: {
      "no-console": ["error", { allow: ["warn", "error", "debug"] }],
      // Vite hooks return a value in some branches and nothing in others.
      "typescript/consistent-return": "off",
      // Boundary casts (linkedom documents, RPC hosts) are deliberate here.
      "typescript/no-unsafe-type-assertion": "off",
      // Factory functions keep their helpers private on purpose.
      "unicorn/consistent-function-scoping": "off",
      // BroadcastChannel.postMessage takes no target origin.
      "unicorn/require-post-message-target-origin": "off",
      // Window globals are namespaced as `__vite_a11y_*__`.
      "no-underscore-dangle": "off",
      // CSS and virtual modules are imported for their side effects.
      "import/no-unassigned-import": "off",
      "import/no-named-as-default": "off",
      "oxc/no-map-spread": "off",
      "vite-plus/prefer-vite-plus-imports": "error",
    },
    overrides: [
      {
        files: ["**/*.test.ts"],
        plugins: ["vitest"],
        rules: {
          "typescript/unbound-method": "off",
          "typescript/no-misused-spread": "off",
          "typescript/no-extraneous-class": "off",
          "typescript/no-unsafe-class-instance-assignment": "off",
          "vitest/require-mock-type-parameters": "off",
        },
      },
      {
        // Browser tests act step by step: awaiting in sequence is the point.
        files: ["e2e/**"],
        rules: {
          "no-await-in-loop": "off",
        },
      },
      {
        // The playground is a deliberately flawed demo app.
        files: ["apps/playground/**"],
        rules: {
          "no-console": "off",
        },
      },
    ],
  },
  run: {
    cache: true,
  },
});
