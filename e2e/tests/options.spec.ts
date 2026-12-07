import { PLAYGROUND_DEFAULT_HIGHLIGHT_URL } from "../playwright.config.ts";
import { expect, test } from "./fixtures.ts";

// A second playground dev server runs with `a11y({ defaultHighlight: true })`.
test.describe("defaultHighlight option", () => {
  test.use({ baseURL: PLAYGROUND_DEFAULT_HIGHLIGHT_URL });

  test("highlights every violation as soon as results arrive", async ({ panel }) => {
    await panel.gotoAndOpen("/");

    const { elements } = await panel.readSummary();
    // html-has-lang targets <html>, which is never highlighted
    const rootElements = await panel.elementCount(panel.card("html-has-lang"));
    await expect(panel.pageBadges).toHaveCount(elements - rootElements);
    expect(await panel.pageBadgeNumbers()).toEqual(
      Array.from({ length: elements - rootElements }, (_, i) => i + 1),
    );
    await expect(panel.highlightAll(panel.card("image-alt"))).toHaveText(/Remove highlights/);
  });

  test("highlights the new page after navigating", async ({ panel }) => {
    await panel.gotoAndOpen("/");
    await expect(panel.pageBadges).not.toHaveCount(0);

    await panel.navigate("Contact");
    await panel.waitForResults();

    const card = panel.card("label", "/contact");
    await expect(panel.highlightAll(card)).toHaveText(/Remove highlights/);
    await expect(panel.pageBadges).not.toHaveCount(0);
    // Only elements that exist on this page are highlighted
    expect(await panel.highlightedElementCount()).toBe(await panel.pageBadges.count());
  });
});
