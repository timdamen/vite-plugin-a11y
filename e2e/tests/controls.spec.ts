import { expect, test } from "./fixtures.ts";

test.describe("controls", () => {
  test.describe("run scan", () => {
    test("shows progress and returns the results", async ({ panel }) => {
      await panel.gotoAndOpen("/");
      const before = await panel.readSummary();

      await panel.runScan.click();

      await expect(panel.runScan).toHaveText(/Scanning/);
      await expect(panel.runScan).toBeDisabled();
      await expect(panel.runScan).toHaveText(/Run Scan/);
      await expect(panel.runScan).toBeEnabled();
      expect(await panel.readSummary()).toEqual(before);
    });
  });

  test.describe("clear results", () => {
    test("empties the panel and removes highlights", async ({ panel }) => {
      await panel.gotoAndOpen("/");
      await panel.highlightAll(panel.card("image-alt")).click();
      await expect(panel.pageBadges).not.toHaveCount(0);

      await panel.clearResults.click();

      await expect(panel.emptyState).toBeVisible();
      await expect(panel.cards).toHaveCount(0);
      await expect(panel.summary).toBeHidden();
      await expect(panel.pageBadges).toHaveCount(0);
      expect(await panel.highlightedElementCount()).toBe(0);
      // Nothing left to clear, copy or filter
      await expect(panel.clearResults).toBeDisabled();
      await expect(panel.copyReport).toBeDisabled();
      await expect(panel.wcagFilter).toBeHidden();
      await expect(panel.dockButton).toHaveText("");
    });

    test("explains that an empty result is not a clean bill of health", async ({ panel }) => {
      await panel.gotoAndOpen("/");
      await panel.clearResults.click();

      await expect(panel.emptyState).toBeVisible();
      await expect(panel.frame.getByText(/does not necessarily mean/)).toBeVisible();
      await expect(panel.frame.getByRole("link", { name: "WCAG guidelines" })).toHaveAttribute(
        "href",
        "https://www.w3.org/WAI/standards-guidelines/wcag/",
      );
    });

    test("finds the violations again on the next scan", async ({ panel }) => {
      await panel.gotoAndOpen("/");
      const before = await panel.readSummary();
      await panel.clearResults.click();
      await expect(panel.emptyState).toBeVisible();

      await panel.runScan.click();

      await panel.waitForResults();
      expect(await panel.readSummary()).toEqual(before);
      await expect(panel.dockButton).toHaveText(String(before.violations));
    });
  });

  test.describe("copy report", () => {
    test("copies a plain-text report to the clipboard", async ({ panel, page }) => {
      await panel.gotoAndOpen("/");
      const { violations } = await panel.readSummary();

      await panel.copyReport.click();

      await expect(panel.frame.getByText("Report copied to clipboard")).toBeVisible();
      const report = await page.evaluate(() => navigator.clipboard.readText());
      expect(report).toContain("Accessibility Report");
      expect(report).toContain("Route: /");
      expect(report).toContain(`Total Issues: ${violations}`);
      expect(report).toContain("[CRITICAL] image-alt");
      expect(report).toMatch(/Learn more: https:\/\/dequeuniversity\.com\/rules\/axe\//);
      // One block per violation
      expect(report.match(/^\[(CRITICAL|SERIOUS|MODERATE|MINOR)\]/gm)).toHaveLength(violations);
    });

    test("dismisses the confirmation", async ({ panel }) => {
      await panel.gotoAndOpen("/");
      await panel.copyReport.click();
      const toast = panel.frame.getByText("Report copied to clipboard");
      await expect(toast).toBeVisible();

      await panel.frame.getByRole("button", { name: "Dismiss" }).click();

      await expect(toast).toBeHidden();
    });
  });

  test.describe("WCAG level filter", () => {
    test("narrows the list to a conformance level and back", async ({ panel }) => {
      await panel.gotoAndOpen("/");
      const all = await panel.readSummary();
      const allRules = await panel.ruleIds();
      // The playground has level A and AA violations, and best-practice ones without a level
      expect(allRules).toEqual(expect.arrayContaining(["image-alt", "color-contrast"]));
      expect(allRules).toContain("heading-order");

      await panel.filterByWcagLevel("Level A");

      const levelA = await panel.ruleIds();
      expect(levelA).toContain("image-alt");
      expect(levelA).not.toContain("color-contrast");
      expect(levelA).not.toContain("heading-order");
      for (const card of await panel.cards.all()) {
        await expect(card).toContainText("WCAG A");
        await expect(card).not.toContainText("WCAG AA");
      }
      expect((await panel.readSummary()).violations).toBe(levelA.length);

      await panel.filterByWcagLevel("Level AA");

      const levelAA = await panel.ruleIds();
      expect(levelAA).toEqual(expect.arrayContaining([...levelA, "color-contrast"]));
      expect(levelAA).not.toContain("heading-order");

      await panel.filterByWcagLevel("Level AAA");

      // AAA includes everything below it
      expect(await panel.ruleIds()).toEqual(expect.arrayContaining(levelAA));

      await panel.filterByWcagLevel("No filter");

      expect(await panel.readSummary()).toEqual(all);
      expect(await panel.ruleIds()).toEqual(allRules);
    });

    test("updates the impact tiles", async ({ panel }) => {
      await panel.gotoAndOpen("/");
      const moderate = panel.stats.nth(2);
      // heading-order is the playground's moderate violation and has no WCAG level
      await expect(moderate).not.toContainText(/^moderate\s*0/i);

      await panel.filterByWcagLevel("Level A");

      await expect(moderate).toContainText(/moderate\s*0\s*0 elements/i);
    });
  });

  test.describe("auto-scan", () => {
    test("is off by default: new content is only found by a manual scan", async ({
      panel,
      page,
    }) => {
      await panel.gotoAndOpen("/interactive");
      const before = await panel.readSummary();
      await expect(panel.autoScan).toHaveAttribute("aria-checked", "false");

      // Adds product cards with unlabelled images
      await panel.clickInApp(page.getByRole("button", { name: /Load More/ }));
      await page.waitForTimeout(1500);

      expect(await panel.readSummary()).toEqual(before);

      await panel.runScan.click();

      await expect
        .poll(async () => (await panel.readSummary()).elements)
        .toBeGreaterThan(before.elements);
    });

    test("rescans after user interaction when enabled", async ({ panel, page }) => {
      await panel.gotoAndOpen("/interactive");
      const before = await panel.readSummary();

      await panel.autoScan.click();

      await expect(panel.autoScan).toHaveAttribute("aria-checked", "true");
      await expect(
        panel.frame.getByText("Scanning automatically on mouse, keyboard, and touch events"),
      ).toBeVisible();

      await panel.clickInApp(page.getByRole("button", { name: /Load More/ }));

      // No manual scan: the click alone triggers it
      await expect
        .poll(async () => (await panel.readSummary()).elements)
        .toBeGreaterThan(before.elements);
    });

    test("rescans after keyboard input when enabled", async ({ panel, page }) => {
      await panel.gotoAndOpen("/interactive");
      const before = await panel.readSummary();
      await panel.autoScan.click();
      await expect(panel.autoScan).toHaveAttribute("aria-checked", "true");

      // Typing a name renders a profile preview with low-contrast text
      const input = page.locator(".profile-editor input, input").first();
      await input.evaluate((element) => (element as HTMLInputElement).focus());
      await page.keyboard.type("Ada Lovelace");

      await expect
        .poll(async () => (await panel.readSummary()).elements)
        .toBeGreaterThan(before.elements);
    });

    test("stops rescanning when disabled again", async ({ panel, page }) => {
      await panel.gotoAndOpen("/interactive");
      await panel.autoScan.click();
      await expect(panel.autoScan).toHaveAttribute("aria-checked", "true");

      await panel.autoScan.click();

      await expect(panel.autoScan).toHaveAttribute("aria-checked", "false");
      await expect(panel.frame.getByText(/Scanning automatically/)).toBeHidden();
      const before = await panel.readSummary();

      await panel.clickInApp(page.getByRole("button", { name: /Load More/ }));
      await page.waitForTimeout(1500);

      expect(await panel.readSummary()).toEqual(before);
    });

    test("stays enabled when the panel is reopened", async ({ panel, page }) => {
      await panel.gotoAndOpen("/interactive");
      await panel.autoScan.click();
      await expect(panel.autoScan).toHaveAttribute("aria-checked", "true");

      // Reloading the panel's iframe is what closing and reopening the dock does
      await page.frame({ url: /__vite-a11y/ })!.evaluate(() => location.reload());

      await expect(panel.heading).toBeVisible();
      await expect(panel.autoScan).toHaveAttribute("aria-checked", "true");
    });
  });
});
