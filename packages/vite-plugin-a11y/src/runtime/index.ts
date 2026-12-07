import type {
  A11yRuntimeConfig,
  A11yViolation,
  A11yWindow,
  ElementIdPayload,
  HighlightPayload,
  PageCommand,
} from "../shared/types.ts";
import {
  DEFAULT_ROOT_SELECTORS,
  HMR_EVENT_PREFIX,
  RUNTIME_EVENTS,
  SERVER_EVENTS,
} from "../shared/constants.ts";
import { createActiveTabTracker } from "./active-tab-tracker.ts";
import { createAxeRunner } from "./axe-runner.ts";
import { waitForDomIdle } from "./dom-idle.ts";
import { createHighlighter } from "./highlighter.ts";
import { createLogger } from "./logger.ts";
import { isRootElementSelector } from "./root-element-checker.ts";
import { createRouteTracker, getCurrentRoute } from "./route-tracker.ts";
import { createScanner } from "./scanner.ts";
import { createViolationManager } from "./violation-manager.ts";

/**
 * The subset of Vite's `import.meta.hot` the runtime needs. Passed in by the
 * virtual entry module, because Vite only injects `import.meta.hot` into
 * modules it transforms itself.
 */
export interface HotChannel {
  send: (event: string, payload?: unknown) => void;
  on: (event: string, handler: (payload: never) => void) => void;
}

type ScanMode = "replace" | "merge";

/**
 * Boots accessibility scanning in the page: runs axe-core, tracks routes,
 * draws highlights, and talks to the dev server over Vite's HMR socket.
 */
export function setupA11yRuntime(config: A11yRuntimeConfig, hot?: HotChannel): void {
  if (typeof window === "undefined") {
    return;
  }

  // Only the top-level page is scanned. Iframes (including the DevTools
  // panels, which are served by the same dev server) are skipped.
  if (window.self !== window.top) {
    return;
  }

  const win = window as A11yWindow;
  if (win.__vite_a11y_initialized__) {
    return;
  }
  win.__vite_a11y_initialized__ = true;

  const rootSelectors = config.rootSelectors?.length
    ? config.rootSelectors
    : DEFAULT_ROOT_SELECTORS;

  function send(event: string, payload?: unknown): void {
    try {
      hot?.send(`${HMR_EVENT_PREFIX}:${event}`, payload);
    } catch {
      // The socket may be closed while the dev server restarts
    }
  }

  /**
   * Listens for a command from the DevTools panel. Commands addressed to
   * another tab are ignored, so a panel only ever drives its own page.
   */
  function on(event: string, handler: (payload: never) => void): void {
    hot?.on(`${HMR_EVENT_PREFIX}:${event}`, (command: PageCommand<never>) => {
      if (command?.tabId && command.tabId !== TAB_ID) {
        return;
      }
      handler(command?.payload);
    });
  }

  const logger = createLogger(config.logIssues);
  const highlighter = createHighlighter();
  const violationManager = createViolationManager();

  const activeTabTracker = createActiveTabTracker((status) => {
    send(RUNTIME_EVENTS.ACTIVE_TAB_CHANGED, status);
  });
  activeTabTracker.initialize();
  const TAB_ID = activeTabTracker.getTabId();

  const axeRunner = createAxeRunner(config.axe, (isRunning) => {
    send(RUNTIME_EVENTS.SCAN_RUNNING, { tabId: TAB_ID, value: isRunning });
  });

  function selectorOf(target: A11yViolation["nodes"][number]["target"]): string {
    return Array.isArray(target) ? target.join(" ") : String(target);
  }

  /** Violations for this tab, annotated with what only the page can know. */
  function collectViolations(): Array<A11yViolation> {
    const currentRoute = getCurrentRoute();
    return violationManager.getAll(TAB_ID).map((violation) => ({
      ...violation,
      nodes: violation.nodes.map((node) => ({
        ...node,
        isRoot:
          violation.route === currentRoute
            ? isRootElementSelector(selectorOf(node.target), rootSelectors)
            : node.isRoot,
      })),
    }));
  }

  function broadcastViolations(): void {
    send(RUNTIME_EVENTS.SHOW_VIOLATIONS, {
      violations: collectViolations(),
      currentRoute: getCurrentRoute(),
      tabId: TAB_ID,
    });
  }

  /**
   * Runs a scan and reports the result.
   * - `replace`: a full scan of the page as it is now. Replaces what was known
   *   about the route, so fixed violations disappear.
   * - `merge`: an incremental scan triggered by user interaction. Adds to what
   *   was known, so violations in transient UI (menus, dialogs) accumulate.
   */
  async function scanAndBroadcast(mode: ScanMode): Promise<void> {
    // Capture the route at the start of the scan, not when processing
    const scanRoute = getCurrentRoute();
    const violations = await axeRunner.run();

    if (violations === null) {
      // Another scan is in flight; it will report its own result.
      return;
    }

    for (const v of violations) {
      logger.logViolation(v);
    }

    if (mode === "replace") {
      violationManager.replaceRouteViolations(violations, scanRoute, TAB_ID);
    } else {
      violationManager.processViolations(violations, scanRoute, TAB_ID);
    }

    if (violations.length > 0 || mode === "replace") {
      broadcastViolations();
    }
  }

  const scanner = createScanner(() => {
    void scanAndBroadcast("merge");
  });

  // --- Commands from the DevTools panel (via the dev server) ---

  on(SERVER_EVENTS.CONNECTED, () => {
    send(RUNTIME_EVENTS.ACTIVE_TAB_CHANGED, activeTabTracker.getStatus());
    send(RUNTIME_EVENTS.ROUTE_CHANGED, { tabId: TAB_ID, route: getCurrentRoute() });
    send(RUNTIME_EVENTS.CONSTANT_SCANNING_ENABLED, { tabId: TAB_ID, value: scanner.isEnabled() });
    void scanAndBroadcast("replace");
  });

  on(SERVER_EVENTS.ENABLE_CONSTANT_SCANNING, () => {
    scanner.enable();
    send(RUNTIME_EVENTS.CONSTANT_SCANNING_ENABLED, { tabId: TAB_ID, value: true });
  });

  on(SERVER_EVENTS.DISABLE_CONSTANT_SCANNING, () => {
    scanner.disable();
    send(RUNTIME_EVENTS.CONSTANT_SCANNING_ENABLED, { tabId: TAB_ID, value: false });
  });

  on(SERVER_EVENTS.TRIGGER_SCAN, () => {
    void scanAndBroadcast("replace");
  });

  on(SERVER_EVENTS.RESET, () => {
    violationManager.reset(TAB_ID);
    highlighter.unhighlightAll();
    broadcastViolations();
  });

  on(SERVER_EVENTS.HIGHLIGHT_ELEMENT, (payload: HighlightPayload) => {
    highlighter.highlightElement(payload.selector, payload.id, payload.color);
  });

  on(SERVER_EVENTS.UNHIGHLIGHT_ELEMENT, (selector: string) => {
    highlighter.unhighlightElement(selector);
  });

  on(SERVER_EVENTS.UNHIGHLIGHT_ALL, () => {
    highlighter.unhighlightAll();
  });

  on(SERVER_EVENTS.UPDATE_ELEMENT_ID, (payload: ElementIdPayload) => {
    highlighter.updateElementId(payload.selector, payload.id);
  });

  on(SERVER_EVENTS.REMOVE_ELEMENT_ID_BADGE, (selector: string) => {
    highlighter.removeElementIdBadge(selector);
  });

  on(SERVER_EVENTS.SCROLL_TO_ELEMENT, (selector: string) => {
    highlighter.scrollToElement(selector);
  });

  // --- Page lifecycle ---

  async function scanWhenSettled(): Promise<void> {
    await waitForDomIdle();
    await scanAndBroadcast("replace");
  }

  createRouteTracker((newRoute) => {
    // Highlights belong to the page that was just left
    highlighter.unhighlightAll();
    send(RUNTIME_EVENTS.ROUTE_CHANGED, { tabId: TAB_ID, route: newRoute });
    void scanWhenSettled();
  });

  // Rescan after a hot update, so a fix shows up without reloading
  hot?.on("vite:afterUpdate", () => {
    void scanWhenSettled();
  });

  if (document.readyState === "complete") {
    void scanWhenSettled();
  } else {
    window.addEventListener("load", () => void scanWhenSettled(), { once: true });
  }

  // Exposed for end-to-end tests
  win.__vite_a11y_run__ = () => scanAndBroadcast("replace");

  window.addEventListener("beforeunload", () => {
    activeTabTracker.cleanup();
  });
}
