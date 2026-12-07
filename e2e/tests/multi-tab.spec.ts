import { A11yPanel, expect, test } from "./fixtures.ts";

test.describe("multiple tabs", () => {
  test("each tab's panel shows and controls only its own page", async ({ context, panel }) => {
    await panel.gotoAndOpen("/");
    const home = await panel.readSummary();

    const other = new A11yPanel(await context.newPage());
    await other.gotoAndOpen("/contact");

    // The second tab scanning another route does not leak into the first
    await expect(other.cards.first().getByText("/contact", { exact: true })).toBeVisible();
    expect(await panel.readSummary()).toEqual(home);
    await expect(panel.frame.getByText("/contact", { exact: true })).toHaveCount(0);

    // Highlighting in one tab leaves the other untouched
    await other.page.bringToFront();
    await other.highlightAll(other.card("label")).click();
    await expect(other.pageBadges).not.toHaveCount(0);
    await expect(panel.pageBadges).toHaveCount(0);

    // And so does clearing results
    await panel.page.bringToFront();
    await panel.clearResults.click();
    await expect(panel.emptyState).toBeVisible();
    await expect(other.cards.first()).toBeVisible();
    await expect(other.pageBadges).not.toHaveCount(0);
  });
});
