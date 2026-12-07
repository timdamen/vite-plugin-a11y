import { expect, test } from "./fixtures.ts";

test.describe("highlighting", () => {
  test.beforeEach(async ({ panel }) => {
    await panel.gotoAndOpen("/");
  });

  test("highlights every element of a violation with numbered badges", async ({ panel }) => {
    const card = panel.card("image-alt");
    const count = await panel.elementCount(card);
    expect(count).toBeGreaterThan(1);
    await expect(panel.pageBadges).toHaveCount(0);

    await panel.highlightAll(card).click();

    // On the page: one outlined element and one badge per affected element
    await expect(panel.pageBadges).toHaveCount(count);
    expect(await panel.pageBadgeNumbers()).toEqual(Array.from({ length: count }, (_, i) => i + 1));
    expect(await panel.highlightedElementCount()).toBe(count);

    // In the panel: the card is marked and shows the matching numbers
    await expect(panel.highlightAll(card)).toHaveText(/Remove highlights/);
    await expect(panel.highlightAll(card)).toHaveAttribute("aria-pressed", "true");
    await expect(card.getByRole("button", { name: /^Toggle element \d+$/ })).toHaveCount(count);
  });

  test("removes the highlights again", async ({ panel }) => {
    const card = panel.card("image-alt");
    await panel.highlightAll(card).click();
    await expect(panel.pageBadges).not.toHaveCount(0);

    await panel.highlightAll(card).click();

    await expect(panel.pageBadges).toHaveCount(0);
    expect(await panel.highlightedElementCount()).toBe(0);
    await expect(panel.highlightAll(card)).toHaveText(/Highlight all elements/);
    await expect(panel.highlightAll(card)).toHaveAttribute("aria-pressed", "false");
  });

  test("highlights and unhighlights a single element", async ({ panel, page }) => {
    const card = panel.card("image-alt");
    const items = await panel.expandElements(card);
    const first = items.nth(0);
    const selector = await first.locator("code").innerText();

    await first.getByRole("button", { name: "Highlight element" }).click();

    await expect(panel.pageBadges).toHaveCount(1);
    await expect(panel.pageBadges).toHaveText("1");
    await expect(page.locator(selector)).toHaveCSS("outline-style", "dotted");
    // The panel shows the same number next to the element
    await expect(first.getByText("1", { exact: true })).toBeVisible();

    await first.getByRole("button", { name: "Remove highlight" }).click();

    await expect(panel.pageBadges).toHaveCount(0);
    await expect(page.locator(selector)).not.toHaveCSS("outline-style", "dotted");
  });

  test("renumbers the remaining badges when one is removed", async ({ panel }) => {
    const items = await panel.expandElements(panel.card("image-alt"));
    for (const index of [0, 1, 2]) {
      await items.nth(index).getByRole("button", { name: "Highlight element" }).click();
    }
    await expect(panel.pageBadges).toHaveCount(3);
    expect(await panel.pageBadgeNumbers()).toEqual([1, 2, 3]);

    await items.nth(0).getByRole("button", { name: "Remove highlight" }).click();

    await expect(panel.pageBadges).toHaveCount(2);
    await expect.poll(() => panel.pageBadgeNumbers()).toEqual([1, 2]);
  });

  test("toggles a single element from the numbered buttons on the card", async ({ panel }) => {
    const card = panel.card("image-alt");
    const count = await panel.elementCount(card);
    await panel.highlightAll(card).click();
    await expect(panel.pageBadges).toHaveCount(count);

    await card.getByRole("button", { name: "Toggle element 1", exact: true }).click();

    await expect(panel.pageBadges).toHaveCount(count - 1);
    // Not every element is pinned anymore
    await expect(panel.highlightAll(card)).toHaveText(/Highlight all elements/);
  });

  test("numbers highlights continuously across violations", async ({ panel }) => {
    const imageAlt = panel.card("image-alt");
    const count = await panel.elementCount(imageAlt);
    await panel.highlightAll(imageAlt).click();
    await expect(panel.pageBadges).toHaveCount(count);

    const label = panel.card("label");
    const labelCount = await panel.elementCount(label);
    await panel.highlightAll(label).click();

    await expect(panel.pageBadges).toHaveCount(count + labelCount);
    expect(await panel.pageBadgeNumbers()).toEqual(
      Array.from({ length: count + labelCount }, (_, i) => i + 1),
    );
  });

  test("scrolls an element into view and highlights it", async ({ panel, page }) => {
    const items = await panel.expandElements(panel.card("image-alt"));
    const last = items.last();
    const selector = await last.locator("code").innerText();
    await expect(page.locator(selector)).not.toBeInViewport();

    await last.getByRole("button", { name: "Scroll to element" }).click();

    await expect(page.locator(selector)).toBeInViewport();
    await expect(page.locator(selector)).toHaveCSS("outline-style", "dotted");
    await expect(panel.pageBadges).toHaveCount(1);
  });

  test("keeps badges attached to their element while the page scrolls", async ({ panel, page }) => {
    const items = await panel.expandElements(panel.card("image-alt"));
    const selector = await items.nth(1).locator("code").innerText();
    await items.nth(1).getByRole("button", { name: "Highlight element" }).click();
    await expect(panel.pageBadges).toHaveCount(1);

    const offset = async () => {
      const badge = await panel.pageBadges.boundingBox();
      const element = await page.locator(selector).boundingBox();
      return { x: badge!.x - element!.x, y: badge!.y - element!.y };
    };
    const before = await offset();

    await page.evaluate(() => window.scrollBy(0, 200));

    await expect.poll(offset).toEqual(before);
  });

  test("does not highlight root-level elements", async ({ panel }) => {
    // <html> has no lang attribute in the playground
    const card = panel.card("html-has-lang");
    await expect(card).toHaveCount(1);

    await expect(panel.highlightAll(card)).toBeDisabled();
    const items = await panel.expandElements(card);
    await expect(items).toHaveCount(1);
    await expect(items).toContainText("Root-level element: cannot be highlighted.");
    await expect(items.getByRole("button")).toHaveCount(0);
    await expect(panel.pageBadges).toHaveCount(0);
  });
});
