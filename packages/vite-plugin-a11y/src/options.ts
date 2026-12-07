import type { RunOptions as AxeRunOptions, Spec as AxeOptions } from "axe-core";
import { DEFAULT_ROOT_SELECTORS } from "./shared/constants.ts";

export interface A11yPluginOptions {
  /**
   * Enable in-browser scanning and the DevTools panel.
   * @default true during `vite dev`, false otherwise
   */
  enabled?: boolean;

  /**
   * Automatically highlight every violation on the current page as soon as it
   * is detected.
   * @default false
   */
  defaultHighlight?: boolean;

  /**
   * Log violations to the browser console.
   * @default true
   */
  logIssues?: boolean;

  /** Configure the underlying axe-core runner. */
  axe?: {
    /** Passed to `axe.configure()`. */
    options?: AxeOptions;
    /** Passed to `axe.run()`. */
    runOptions?: AxeRunOptions;
  };

  /**
   * Selectors of elements that wrap the whole app. Violations reported on
   * these (or on their ancestors, like `<body>`) are listed but not
   * highlighted, because the highlight would cover the entire page.
   * @default ['#app', '#root', '#__nuxt', '#__next', '#svelte', '[data-v-app]']
   */
  rootSelectors?: Array<string>;

  /** Build-time report: scans the HTML files emitted by `vite build`. */
  report?: {
    /**
     * Generate a report during `vite build`.
     * @default false
     */
    enabled?: boolean;
    /**
     * Where to write the report, relative to the project root.
     * @default 'a11y-report.md'
     */
    output?: string;
    /**
     * Exit with a non-zero code when violations are found, so CI fails.
     * @default true
     */
    failOnViolation?: boolean;
  };
}

export interface ResolvedA11yOptions {
  enabled: boolean;
  defaultHighlight: boolean;
  logIssues: boolean;
  axe: {
    options?: AxeOptions;
    runOptions?: AxeRunOptions;
  };
  rootSelectors: Array<string>;
  report: {
    enabled: boolean;
    output: string;
    failOnViolation: boolean;
  };
}

export function resolveOptions(
  options: A11yPluginOptions,
  command: "serve" | "build",
): ResolvedA11yOptions {
  return {
    enabled: options.enabled ?? command === "serve",
    defaultHighlight: options.defaultHighlight ?? false,
    logIssues: options.logIssues ?? true,
    axe: {
      options: options.axe?.options,
      runOptions: options.axe?.runOptions,
    },
    rootSelectors: options.rootSelectors ?? [...DEFAULT_ROOT_SELECTORS],
    report: {
      enabled: options.report?.enabled ?? false,
      output: options.report?.output ?? "a11y-report.md",
      failOnViolation: options.report?.failOnViolation ?? true,
    },
  };
}
