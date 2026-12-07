import vue from "@vitejs/plugin-vue";
import a11y from "vite-plugin-a11y";
import { defineConfig } from "vite-plus";

export default defineConfig({
  // Vite DevTools hosts the Accessibility panel. Limited to the dev server:
  // in build mode DevTools starts its build analyzer and keeps running.
  devtools: { apply: "serve" },
  plugins: [
    vue(),
    a11y({
      // Try these:
      // defaultHighlight: true,
      // logIssues: false,
      // axe: { runOptions: { runOnly: ['wcag2a', 'wcag2aa'] } },
    }),
  ],
});
