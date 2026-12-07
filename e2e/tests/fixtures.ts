import type { FrameLocator, Locator, Page } from "@playwright/test";
import process from "node:process";
import { test as base, expect } from "@playwright/test";

/** localStorage key the DevTools client reads its auth token from. */
const DEVTOOLS_AUTH_TOKEN_KEY = "__DEVFRAME_CONNECTION_AUTH_TOKEN__";
const DOCK_ID = "vite-plugin-a11y";

export interface Summary {
  violations: number;
  elements: number;
  pages: number;
}

/** Page object for the Accessibility panel inside the Vite DevTools dock. */
export class A11yPanel {
  readonly page: Page;
  /** The panel's document: an iframe inside the dock's shadow root. */
  readonly frame: FrameLocator;

  readonly heading: Locator;
  readonly runScan: Locator;
  readonly clearResults: Locator;
  readonly copyReport: Locator;
  readonly autoScan: Locator;
  readonly wcagFilter: Locator;
  readonly summary: Locator;
  readonly stats: Locator;
  readonly cards: Locator;
  readonly groupHeadings: Locator;
  readonly emptyState: Locator;
  readonly skeleton: Locator;
  readonly currentPageFirst: Locator;

  /** Highlight badges the plugin draws on the app's page. */
  readonly pageBadges: Locator;
  /** The Accessibility button in the dock bar. */
  readonly dockButton: Locator;

  constructor(page: Page) {
    this.page = page;
    this.frame = page.frameLocator('iframe[title="Accessibility"]');

    this.heading = this.frame.getByRole("heading", { name: "Accessibility Violations" });
    this.runScan = this.frame.getByRole("button", { name: /Run Scan|Scanning/ });
    this.clearResults = this.frame.getByRole("button", { name: "Clear Results" });
    this.copyReport = this.frame.getByRole("button", { name: "Copy Report" });
    this.autoScan = this.frame.getByRole("switch");
    this.wcagFilter = this.frame.getByRole("combobox", { name: "WCAG level filter" });
    this.summary = this.frame.getByRole("region", { name: "Summary" });
    this.stats = this.summary.locator('[class*="grid"] > *');
    this.cards = this.frame.locator("article");
    this.groupHeadings = this.frame.getByRole("heading", { level: 2 });
    this.emptyState = this.frame.getByRole("heading", { name: "No issues found" });
    this.skeleton = this.frame.getByRole("status", {
      name: "Scanning for accessibility violations",
    });
    this.currentPageFirst = this.frame.getByRole("checkbox", {
      name: "Show issues on current page first",
    });

    this.pageBadges = page.locator(".__vite_a11y_highlight_id_badge__");
    this.dockButton = page.getByRole("button", { name: "Accessibility", exact: true });
  }

  /** Opens a playground page and waits for the plugin's first scan of it. */
  async goto(path = "/"): Promise<void> {
    await this.page.goto(path);
    await this.waitForDock();
  }

  /** Waits until DevTools trusts this browser and the plugin's dock entry exists. */
  async waitForDock(): Promise<void> {
    await this.page.waitForFunction((dockId) => {
      const context = (
        globalThis as unknown as {
          __DEVFRAME_HUB_CLIENT_CONTEXT__?: {
            rpc: { isTrusted: boolean };
            docks: { entries: Array<{ id: string }> };
          };
        }
      ).__DEVFRAME_HUB_CLIENT_CONTEXT__;
      return !!context?.rpc.isTrusted && context.docks.entries.some((e) => e.id === dockId);
    }, DOCK_ID);
  }

  /** Opens the Accessibility panel through the DevTools client API. */
  async open(): Promise<void> {
    await this.page.evaluate(async (dockId) => {
      const context = (
        globalThis as unknown as {
          __DEVFRAME_HUB_CLIENT_CONTEXT__: {
            docks: { switchEntry: (id: string) => Promise<unknown> };
          };
        }
      ).__DEVFRAME_HUB_CLIENT_CONTEXT__;
      await context.docks.switchEntry(dockId);
    }, DOCK_ID);
    await expect(this.heading).toBeVisible();
    await this.waitForResults();
  }

  /** Opens a playground page and the panel, ready to interact with. */
  async gotoAndOpen(path = "/"): Promise<void> {
    await this.goto(path);
    await this.open();
  }

  /** Waits until the panel has finished loading and shows violation cards. */
  async waitForResults(): Promise<void> {
    await expect(this.skeleton).toBeHidden();
    await expect(this.cards.first()).toBeVisible();
    await expect(this.runScan).toHaveText(/Run Scan/);
  }

  /** The numbers in the "N violations affecting M elements on P pages" line. */
  async readSummary(): Promise<Summary> {
    const text = (await this.summary.locator("p").first().innerText()).replace(/\s+/g, " ");
    const match = text.match(/(\d+) violations? affecting (\d+) elements?(?: on (\d+) pages?)?/);
    if (!match) {
      throw new Error(`Unexpected summary text: ${text}`);
    }
    return {
      violations: Number(match[1]),
      elements: Number(match[2]),
      pages: Number(match[3] ?? 0),
    };
  }

  /** The violation card for an axe rule (optionally on a specific route). */
  card(ruleId: string, route?: string): Locator {
    let card = this.cards.filter({
      has: this.frame.locator("code", { hasText: new RegExp(`^${ruleId}$`) }),
    });
    if (route) {
      card = card.filter({ has: this.frame.getByText(route, { exact: true }) });
    }
    return card;
  }

  /** Rule ids of all visible cards, in display order. */
  async ruleIds(): Promise<Array<string>> {
    return this.cards.evaluateAll((cards) =>
      cards.map((card) => card.querySelector("code")?.textContent?.trim() ?? ""),
    );
  }

  /** The "Highlight all elements" / "Remove highlights" toggle of a card. */
  highlightAll(card: Locator): Locator {
    return card.getByRole("button", { name: /Highlight all elements|Remove highlights/ });
  }

  /** How many elements a card reports in its "Affected Elements (n)" line. */
  async elementCount(card: Locator): Promise<number> {
    const text = await card.locator("summary").innerText();
    return Number(text.match(/\((\d+)\)/)?.[1] ?? Number.NaN);
  }

  /** Numbers shown on the highlight badges drawn on the app's page. */
  async pageBadgeNumbers(): Promise<Array<number>> {
    const texts = await this.pageBadges.allInnerTexts();
    return texts.map(Number).toSorted((a, b) => a - b);
  }

  /**
   * Clicks an element of the app. The floating DevTools panel may cover it,
   * so this dispatches the click on the element itself instead of at its
   * screen position.
   */
  async clickInApp(locator: Locator): Promise<void> {
    await locator.evaluate((element) => {
      (element as HTMLElement).click();
    });
  }

  /** Navigates the app with one of its own router links. */
  async navigate(linkName: "Home" | "About" | "Contact" | "Interactive"): Promise<void> {
    await this.clickInApp(this.page.getByRole("link", { name: linkName, exact: true }).first());
  }

  /** Expands a card's "Affected Elements" list and returns its items. */
  async expandElements(card: Locator): Promise<Locator> {
    const details = card.locator("details");
    if (!(await details.evaluate((el) => (el as HTMLDetailsElement).open))) {
      await card.locator("summary").click();
    }
    return card.locator("details li");
  }

  /** Selects a level in the WCAG filter. */
  async filterByWcagLevel(label: "No filter" | "Level A" | "Level AA" | "Level AAA") {
    await this.wcagFilter.click();
    await this.frame.getByRole("option", { name: label, exact: true }).click();
    await expect(this.wcagFilter).toHaveText(new RegExp(label));
  }

  /** Elements on the app's page that currently carry a highlight outline. */
  async highlightedElementCount(): Promise<number> {
    return this.page.evaluate(
      () =>
        [...document.querySelectorAll<HTMLElement>("body *")].filter(
          (el) => el.style.outline.includes("dotted") && !el.closest("devframes-dock-embedded"),
        ).length,
    );
  }
}

export const test = base.extend<{ panel: A11yPanel }>({
  // Present this run's DevTools auth token before any page script runs.
  context: async ({ context }, use) => {
    const token = process.env.A11Y_E2E_AUTH_TOKEN;
    if (!token) {
      throw new Error("A11Y_E2E_AUTH_TOKEN is not set; run the tests through playwright.config.ts");
    }
    await context.addInitScript(
      ([key, value]) => {
        localStorage.setItem(key, value);
      },
      [DEVTOOLS_AUTH_TOKEN_KEY, token] as const,
    );
    await use(context);
  },
  panel: async ({ page }, use) => {
    await use(new A11yPanel(page));
  },
});

export { expect };
