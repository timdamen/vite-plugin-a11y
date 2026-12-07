import vue from "@vitejs/plugin-vue";
import a11y from "vite-plugin-a11y";
import { defineConfig } from "vite-plus";

// The end-to-end tests (see /e2e) start this playground with a per-run secret,
// so their browser is trusted by Vite DevTools without the terminal prompt.
const e2eAuthToken = process.env.A11Y_E2E_AUTH_TOKEN;

export default defineConfig({
  // Vite DevTools hosts the Accessibility panel. Limited to the dev server:
  // in build mode DevTools starts its build analyzer and keeps running.
  devtools: {
    apply: "serve",
    clientAuthTokens: e2eAuthToken ? [e2eAuthToken] : [],
  },
  plugins: [
    vue(),
    a11y({
      // Try these:
      // logIssues: false,
      // axe: { runOptions: { runOnly: ['wcag2a', 'wcag2aa'] } },
      defaultHighlight: process.env.A11Y_PLAYGROUND_DEFAULT_HIGHLIGHT === "true",
    }),
  ],
});
