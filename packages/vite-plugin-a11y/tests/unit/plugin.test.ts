import type { Plugin, ViteDevServer } from "vite";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { build, createServer } from "vite";
import { afterEach, beforeEach, describe, expect, it } from "vite-plus/test";
import a11y from "../../src/index.ts";
import { VIRTUAL_RUNTIME_ID } from "../../src/shared/constants.ts";

const INDEX_HTML = `<!DOCTYPE html>
<html lang="en">
  <head><title>Fixture</title></head>
  <body><main><h1>Fixture</h1><img src="data:image/png;base64,AA=="></main></body>
</html>`;

describe("a11y plugin", () => {
  let root: string;
  let server: ViteDevServer | undefined;

  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), "vite-a11y-plugin-"));
    await writeFile(join(root, "index.html"), INDEX_HTML);
  });

  afterEach(async () => {
    await server?.close();
    server = undefined;
    await rm(root, { recursive: true, force: true });
  });

  async function startServer(plugin: Plugin): Promise<ViteDevServer> {
    server = await createServer({
      root,
      configFile: false,
      logLevel: "silent",
      server: { middlewareMode: true, ws: false },
      optimizeDeps: { noDiscovery: true, include: [] },
      plugins: [plugin],
    });
    return server;
  }

  it("is a named Vite plugin with a DevTools hook", () => {
    const plugin = a11y();
    expect(plugin.name).toBe("vite-plugin-a11y");
    expect(plugin.devtools?.setup).toBeTypeOf("function");
  });

  it("injects the runtime into served HTML during dev", async () => {
    const dev = await startServer(a11y());

    const html = await dev.transformIndexHtml("/", INDEX_HTML);

    expect(html).toContain(`src="/@id/__x00__${VIRTUAL_RUNTIME_ID}"`);
  });

  it("respects the configured base", async () => {
    server = await createServer({
      root,
      base: "/docs/",
      configFile: false,
      logLevel: "silent",
      server: { middlewareMode: true, ws: false },
      optimizeDeps: { noDiscovery: true, include: [] },
      plugins: [a11y()],
    });

    const html = await server.transformIndexHtml("/docs/", INDEX_HTML);

    expect(html).toContain(`src="/docs/@id/__x00__${VIRTUAL_RUNTIME_ID}"`);
  });

  it("does not inject anything when disabled", async () => {
    const dev = await startServer(a11y({ enabled: false }));

    const html = await dev.transformIndexHtml("/", INDEX_HTML);

    expect(html).not.toContain(VIRTUAL_RUNTIME_ID);
  });

  it("serves a runtime entry that boots with the plugin options", async () => {
    const dev = await startServer(
      a11y({
        logIssues: false,
        rootSelectors: ["#shell"],
        axe: { runOptions: { runOnly: ["wcag2a"] } },
      }),
    );

    const resolved = await dev.pluginContainer.resolveId(VIRTUAL_RUNTIME_ID);
    const loaded = await dev.pluginContainer.load(resolved!.id);
    const code = typeof loaded === "string" ? loaded : (loaded?.code ?? "");

    expect(code).toContain("setupA11yRuntime(");
    expect(code).toContain('"logIssues":false');
    expect(code).toContain('"rootSelectors":["#shell"]');
    expect(code).toContain('"runOnly":["wcag2a"]');
    expect(code).toMatch(/from "\/@fs\/.+runtime/);
  });

  it("leaves production builds untouched by default", async () => {
    await build({ root, configFile: false, logLevel: "silent", plugins: [a11y()] });

    const html = await readFile(join(root, "dist/index.html"), "utf8");
    expect(html).not.toContain(VIRTUAL_RUNTIME_ID);
    await expect(readFile(join(root, "a11y-report.md"), "utf8")).rejects.toThrow("ENOENT");
  });

  it("writes a build report when enabled", async () => {
    const exitCode = process.exitCode;
    try {
      await build({
        root,
        configFile: false,
        logLevel: "silent",
        plugins: [a11y({ report: { enabled: true } })],
      });

      const report = await readFile(join(root, "a11y-report.md"), "utf8");
      expect(report).toContain("### image-alt");
      expect(process.exitCode).toBe(1);
    } finally {
      process.exitCode = exitCode;
    }
  });
});
