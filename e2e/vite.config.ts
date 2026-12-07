import { defineConfig } from "vite-plus";

export default defineConfig({
  run: {
    tasks: {
      // End-to-end tests drive the playground with the built plugin, so both
      // halves of the plugin are built first. Never cached: the result depends
      // on a real browser and real dev servers, not just on input files.
      e2e: {
        command: "playwright test",
        cache: false,
        dependsOn: ["vite-plugin-a11y#build", "vite-plugin-a11y-client#build"],
      },
    },
  },
});
