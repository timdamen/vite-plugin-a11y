import { describe, expect, it } from "vite-plus/test";
import { resolveOptions } from "../../src/options.ts";
import { DEFAULT_ROOT_SELECTORS } from "../../src/shared/constants.ts";

describe("resolveOptions", () => {
  it("enables scanning in dev and disables it in build by default", () => {
    expect(resolveOptions({}, "serve").enabled).toBe(true);
    expect(resolveOptions({}, "build").enabled).toBe(false);
  });

  it("applies defaults", () => {
    expect(resolveOptions({}, "serve")).toEqual({
      enabled: true,
      defaultHighlight: false,
      logIssues: true,
      axe: { options: undefined, runOptions: undefined },
      rootSelectors: [...DEFAULT_ROOT_SELECTORS],
      report: { enabled: false, output: "a11y-report.md", failOnViolation: true },
    });
  });

  it("keeps user-provided values", () => {
    const resolved = resolveOptions(
      {
        enabled: false,
        defaultHighlight: true,
        logIssues: false,
        axe: { runOptions: { runOnly: ["wcag2a"] } },
        rootSelectors: ["#shell"],
        report: { enabled: true, output: "reports/a11y.md", failOnViolation: false },
      },
      "serve",
    );

    expect(resolved).toEqual({
      enabled: false,
      defaultHighlight: true,
      logIssues: false,
      axe: { options: undefined, runOptions: { runOnly: ["wcag2a"] } },
      rootSelectors: ["#shell"],
      report: { enabled: true, output: "reports/a11y.md", failOnViolation: false },
    });
  });
});
