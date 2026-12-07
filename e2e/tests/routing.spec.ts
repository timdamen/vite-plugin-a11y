import { expect, test } from "./fixtures.ts";

test.describe("routing", () => {
  test("scans a deep route when it is opened directly", async ({ panel }) => {
    await panel.gotoAndOpen("/contact");

    const summary = await panel.readSummary();
    expect(summary.pages).toBe(1);
    for (const card of await panel.cards.all()) {
      await expect(card.getByText("/contact", { exact: true })).toBeVisible();
    }
  });

  test("tracks violations per route while navigating", async ({ panel, page }) => {
    await panel.gotoAndOpen("/");
    const home = await panel.readSummary();

    await panel.navigate("About");

    await expect(page).toHaveURL(/\/about-us$/);
    await panel.waitForResults();
    await expect.poll(async () => (await panel.readSummary()).pages).toBe(2);
    const both = await panel.readSummary();
    expect(both.violations).toBeGreaterThan(home.violations);

    // Results of both routes are kept, each labelled with its route
    await expect(panel.card("image-alt", "/")).toHaveCount(1);
    await expect(panel.card("image-alt", "/about-us")).toHaveCount(1);
  });

  test("shows the current page first and other pages after", async ({ panel }) => {
    await panel.gotoAndOpen("/");
    await panel.navigate("About");
    await panel.waitForResults();
    await expect.poll(async () => (await panel.readSummary()).pages).toBe(2);

    await expect(panel.currentPageFirst).toBeChecked();
    const headings = (await panel.groupHeadings.allInnerTexts()).map((text) => text.split("\n")[0]);
    const firstOther = headings.findIndex((heading) => /other pages/i.test(heading ?? ""));
    expect(firstOther).toBeGreaterThan(0);
    // Every "current page" group comes before every "other pages" group
    expect(headings.slice(firstOther).every((heading) => /other pages/i.test(heading ?? ""))).toBe(
      true,
    );
    await expect(panel.cards.first().getByText("/about-us", { exact: true })).toBeVisible();

    // Without the option, violations are grouped by impact only
    await panel.currentPageFirst.click();

    await expect(panel.currentPageFirst).not.toBeChecked();
    await expect(panel.groupHeadings.filter({ hasText: /other pages/i })).toHaveCount(0);
  });

  test("only lets you highlight elements of the page that is open", async ({ panel }) => {
    await panel.gotoAndOpen("/");
    await panel.navigate("About");
    await panel.waitForResults();
    await expect(panel.card("image-alt", "/")).toHaveCount(1);

    const otherPage = panel.card("image-alt", "/");
    await expect(otherPage).toContainText("open this page to highlight its elements");
    await expect(panel.highlightAll(otherPage)).toBeDisabled();
    const items = await panel.expandElements(otherPage);
    await expect(items.getByRole("button")).toHaveCount(0);

    const currentPage = panel.card("image-alt", "/about-us");
    await expect(panel.highlightAll(currentPage)).toBeEnabled();
    await panel.highlightAll(currentPage).click();
    await expect(panel.pageBadges).toHaveCount(await panel.elementCount(currentPage));
  });

  test("clears highlights when navigating away", async ({ panel }) => {
    await panel.gotoAndOpen("/");
    const card = panel.card("image-alt");
    await panel.highlightAll(card).click();
    await expect(panel.pageBadges).not.toHaveCount(0);

    await panel.navigate("Contact");
    await panel.waitForResults();

    await expect(panel.pageBadges).toHaveCount(0);
    expect(await panel.highlightedElementCount()).toBe(0);
    // No card is left in the pinned state
    await expect(panel.frame.getByRole("button", { name: "Remove highlights" })).toHaveCount(0);
  });

  test("follows browser back and forward navigation", async ({ panel, page }) => {
    await panel.gotoAndOpen("/");
    await panel.navigate("Interactive");
    await panel.waitForResults();
    await expect(panel.cards.first().getByText("/interactive", { exact: true })).toBeVisible();

    await page.goBack();

    await expect(page).toHaveURL(/\/$/);
    await panel.waitForResults();
    await expect(panel.cards.first().getByText("/", { exact: true })).toBeVisible();
    await expect(panel.highlightAll(panel.card("image-alt", "/"))).toBeEnabled();

    await page.goForward();

    await expect(page).toHaveURL(/\/interactive$/);
    await panel.waitForResults();
    await expect(panel.cards.first().getByText("/interactive", { exact: true })).toBeVisible();
  });

  test("updates the dock badge to the page that is open", async ({ panel }) => {
    await panel.gotoAndOpen("/");
    const home = await panel.readSummary();
    await expect(panel.dockButton).toHaveText(String(home.violations));

    await panel.navigate("About");
    await panel.waitForResults();
    await expect.poll(async () => (await panel.readSummary()).pages).toBe(2);

    // The badge counts everything found in this tab so far
    const all = await panel.readSummary();
    await expect(panel.dockButton).toHaveText(String(all.violations));
  });

  test("jumps to an impact group from the summary tiles", async ({ panel }) => {
    await panel.gotoAndOpen("/about-us");
    const moderate = panel.frame.locator("#moderate-issues");
    await expect(moderate).not.toBeInViewport();

    await panel.summary.getByRole("link", { name: /moderate/i }).click();

    await expect(moderate).toBeInViewport();
  });
});
