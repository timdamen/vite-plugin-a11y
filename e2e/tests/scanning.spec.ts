import type { ConsoleMessage } from "@playwright/test";
import { expect, test } from "./fixtures.ts";

test.describe("scanning", () => {
  test("scans the page on load and logs violations to the browser console", async ({
    page,
    panel,
  }) => {
    const logs: Array<ConsoleMessage> = [];
    page.on("console", (message) => {
      if (message.text().includes("%ca11y%c")) {
        logs.push(message);
      }
    });

    await panel.goto("/");

    await expect
      .poll(() => logs.map((log) => log.text()).join("\n"))
      .toContain("Images must have alternative text");
    // Critical violations are errors, everything else a warning
    const imageAlt = logs.find((log) => log.text().includes("Images must have alternative text"));
    expect(imageAlt?.type()).toBe("error");
    expect(logs.some((log) => log.type() === "warning")).toBe(true);
  });

  test("registers an Accessibility entry in the Vite DevTools dock", async ({ panel }) => {
    await panel.goto("/");

    // The dock bar is minimized to a small handle until the pointer reaches it
    const handle = await panel.page.locator("#devframes-dock-container").boundingBox();
    await panel.page.mouse.move(handle!.x + handle!.width / 2, handle!.y + handle!.height / 2);
    await expect(panel.dockButton).toBeVisible();
    await panel.dockButton.click();

    await expect(panel.heading).toBeVisible();
    await expect(panel.frame.getByRole("link", { name: /axe-core \d+\.\d+/ })).toHaveAttribute(
      "href",
      /dequeuniversity\.com\/rules\/axe\/html\/\d+\.\d+/,
    );
  });

  test("shows the number of violations as a badge on the dock entry", async ({ panel }) => {
    await panel.gotoAndOpen("/");

    const { violations } = await panel.readSummary();
    expect(violations).toBeGreaterThan(0);
    await expect(panel.dockButton).toHaveText(String(violations));
  });

  test("summarizes violations by impact", async ({ panel }) => {
    await panel.gotoAndOpen("/");

    const summary = await panel.readSummary();
    expect(summary.pages).toBe(1);
    await expect(panel.cards).toHaveCount(summary.violations);

    // The four impact tiles add up to the totals
    await expect(panel.stats).toHaveCount(4);
    const tiles = await panel.stats.allInnerTexts();
    expect(tiles.map((tile) => tile.split("\n")[0]?.toLowerCase())).toEqual([
      "critical",
      "serious",
      "moderate",
      "minor",
    ]);
    const counts = tiles.map((tile) => Number(tile.split("\n")[1]));
    const elements = tiles.map((tile) => Number(tile.match(/(\d+) elements?/)?.[1]));
    expect(counts.reduce((a, b) => a + b, 0)).toBe(summary.violations);
    expect(elements.reduce((a, b) => a + b, 0)).toBe(summary.elements);

    // Groups are ordered from most to least severe
    const groups = (await panel.groupHeadings.allInnerTexts()).map((text) =>
      text.split("\n")[0]?.toLowerCase(),
    );
    expect(groups).toEqual(
      ["critical issues", "serious issues", "moderate issues", "minor issues"].filter((group) =>
        groups.includes(group),
      ),
    );
  });

  test("describes each violation and links to its documentation", async ({ panel }) => {
    await panel.gotoAndOpen("/");

    const card = panel.card("image-alt");
    await expect(card).toHaveCount(1);
    await expect(card).toContainText(/critical/i);
    await expect(card).toContainText("WCAG A");
    await expect(card.getByRole("heading", { level: 3 })).toHaveText(
      "Images must have alternative text",
    );
    await expect(card).toContainText("Ensure <img> elements have alternative text");

    const docs = card.getByRole("link", { name: /Learn about the image-alt rule/ });
    await expect(docs).toHaveAttribute("href", /dequeuniversity\.com\/rules\/axe\/.+\/image-alt/);
    await expect(docs).toHaveAttribute("target", "_blank");
  });

  test("lists the affected elements with their selector and how to fix them", async ({
    panel,
    page,
  }) => {
    await panel.gotoAndOpen("/");

    const card = panel.card("image-alt");
    const items = await panel.expandElements(card);
    await expect(items).toHaveCount(await panel.elementCount(card));

    // Every listed selector points at a real <img> without alt text
    const selectors = await items.locator("code").allInnerTexts();
    for (const selector of selectors) {
      const element = page.locator(selector);
      await expect(element).toHaveCount(1);
      expect(await element.evaluate((el) => el.tagName)).toBe("IMG");
      expect(await element.getAttribute("alt")).toBeNull();
    }
    await expect(items.first()).toContainText("Fix any of the following");
  });

  test("does not report the DevTools UI itself", async ({ panel }) => {
    await panel.gotoAndOpen("/");

    for (const card of await panel.cards.all()) {
      await panel.expandElements(card);
    }
    const selectors = await panel.cards.locator("details li code").allInnerTexts();
    expect(selectors.length).toBeGreaterThan(0);
    expect(selectors.join("\n")).not.toMatch(/devframes|vite-devtools|__vite_a11y/);
  });

  test("drops a violation once it is fixed and the page is scanned again", async ({
    panel,
    page,
  }) => {
    await panel.gotoAndOpen("/");
    await expect(panel.card("image-alt")).toHaveCount(1);
    const before = await panel.readSummary();

    await page.evaluate(() => {
      for (const image of document.querySelectorAll("img:not([alt])")) {
        image.setAttribute("alt", "A described image");
      }
    });
    await panel.runScan.click();

    await expect(panel.card("image-alt")).toHaveCount(0);
    await expect
      .poll(async () => (await panel.readSummary()).violations)
      .toBe(before.violations - 1);
  });
});
