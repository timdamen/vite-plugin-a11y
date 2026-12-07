// npm only publishes files inside the package directory, so the repository's
// README and LICENSE are copied next to package.json right before packing.
import { copyFile } from "node:fs/promises";

const root = new URL("../", import.meta.url);
const pkg = new URL("packages/vite-plugin-a11y/", root);

await Promise.all(
  ["README.md", "LICENSE"].map((file) => copyFile(new URL(file, root), new URL(file, pkg))),
);
