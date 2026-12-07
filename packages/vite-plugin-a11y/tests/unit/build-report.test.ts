import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { createBuildReport, htmlFileToRoute } from "../../src/node/build-report.ts";
import { resolveOptions } from "../../src/options.ts";

const ACCESSIBLE_PAGE = `<!DOCTYPE html>
<html lang="en">
  <head><title>Accessible</title></head>
  <body><main><h1>Hello</h1><img src="a.png" alt="A description"></main></body>
</html>`;

const BROKEN_PAGE = `<!DOCTYPE html>
<html lang="en">
  <head><title>Broken</title></head>
  <body><main><h1>Hello</h1><img src="a.png"></main></body>
</html>`;

function createLogger() {
  return { info: vi.fn(), warn: vi.fn(), error: vi.fn() };
}

describe("htmlFileToRoute", () => {
  it.each([
    ["index.html", "/"],
    ["about/index.html", "/about"],
    ["blog/post/index.html", "/blog/post"],
    ["contact.html", "/contact"],
    ["nested/page.html", "/nested/page"],
    ["nested\\page.html", "/nested/page"],
  ])("maps %s to %s", (fileName, route) => {
    expect(htmlFileToRoute(fileName)).toBe(route);
  });
});

describe("createBuildReport", () => {
  let root: string;

  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), "vite-a11y-report-"));
  });

  afterEach(async () => {
    await rm(root, { recursive: true, force: true });
  });

  function options(report: { output?: string; failOnViolation?: boolean } = {}) {
    return resolveOptions({ report: { enabled: true, ...report } }, "build");
  }

  it("does nothing when no page was scanned", async () => {
    const logger = createLogger();
    const report = createBuildReport(options(), root, logger);

    await expect(report.finish()).resolves.toBe(false);
    expect(logger.info).not.toHaveBeenCalled();
    expect(logger.warn).not.toHaveBeenCalled();
  });

  it("passes when every page is clean", async () => {
    const logger = createLogger();
    const report = createBuildReport(options(), root, logger);

    await report.scan("index.html", ACCESSIBLE_PAGE);

    await expect(report.finish()).resolves.toBe(false);
    expect(logger.info).toHaveBeenCalledWith(
      expect.stringContaining("No accessibility violations"),
    );
  });

  it("writes a markdown report and asks to fail the build on violations", async () => {
    const logger = createLogger();
    const report = createBuildReport(options(), root, logger);

    await report.scan("index.html", ACCESSIBLE_PAGE);
    await report.scan("gallery/index.html", BROKEN_PAGE);

    await expect(report.finish()).resolves.toBe(true);

    const markdown = await readFile(join(root, "a11y-report.md"), "utf8");
    expect(markdown).toContain("# Accessibility Report");
    expect(markdown).toContain("Routes scanned: 2");
    expect(markdown).toContain("### image-alt");
    expect(markdown).toContain("Routes: /gallery");
    expect(logger.warn).toHaveBeenCalledWith(expect.stringContaining("image-alt"));
  });

  it("honors output and failOnViolation", async () => {
    const report = createBuildReport(
      options({ output: "reports/a11y.md", failOnViolation: false }),
      root,
      createLogger(),
    );

    await report.scan("index.html", BROKEN_PAGE);

    await expect(report.finish()).resolves.toBe(false);
    await expect(readFile(join(root, "reports/a11y.md"), "utf8")).resolves.toContain("image-alt");
  });
});
