import type { ResolvedA11yOptions } from "../options.ts";
import type { A11yViolation } from "../shared/types.ts";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { runAxeOnHtml } from "./axe-server.ts";
import { formatConsoleSummary, formatMarkdownReport } from "./report-formatter.ts";

export interface BuildReportLogger {
  info: (message: string) => void;
  warn: (message: string) => void;
  error: (message: string) => void;
}

/** Turns an emitted HTML file name into the route it is served at. */
export function htmlFileToRoute(fileName: string): string {
  const normalized = fileName.replaceAll("\\", "/").replace(/^\/+/, "");
  if (normalized === "index.html") {
    return "/";
  }
  if (normalized.endsWith("/index.html")) {
    return `/${normalized.slice(0, -"/index.html".length)}`;
  }
  return `/${normalized.replace(/\.html$/, "")}`;
}

/**
 * Collects violations from the HTML files of a build and writes a markdown
 * report once the build is done.
 */
export function createBuildReport(
  options: ResolvedA11yOptions,
  root: string,
  logger: BuildReportLogger,
) {
  const violations: Array<A11yViolation> = [];
  let scannedRoutes = 0;

  return {
    async scan(fileName: string, html: string): Promise<void> {
      const route = htmlFileToRoute(fileName);
      scannedRoutes++;
      try {
        violations.push(
          ...(await runAxeOnHtml(html, route, {
            axeOptions: options.axe.options,
            runOptions: options.axe.runOptions,
          })),
        );
      } catch (error) {
        logger.warn(`[a11y] Failed to scan ${route}: ${String(error)}`);
      }
    },

    /** Writes the report. Returns true when the build should fail. */
    async finish(): Promise<boolean> {
      if (!scannedRoutes) {
        return false;
      }

      if (!violations.length) {
        logger.info(`[a11y] No accessibility violations found across ${scannedRoutes} routes!`);
        return false;
      }

      const output = resolve(root, options.report.output);
      try {
        await mkdir(dirname(output), { recursive: true });
        await writeFile(output, formatMarkdownReport(violations, scannedRoutes), "utf8");
      } catch (error) {
        logger.error(`[a11y] Failed to write report: ${String(error)}`);
        return false;
      }

      logger.warn(`[a11y] ${formatConsoleSummary(violations, scannedRoutes)}`);
      logger.info(`[a11y] Full report: ${output}`);

      return options.report.failOnViolation;
    },
  };
}
