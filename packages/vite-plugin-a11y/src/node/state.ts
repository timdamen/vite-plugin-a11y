import type { ResolvedA11yOptions } from "../options.ts";
import type {
  A11yStateSnapshot,
  A11yViolation,
  ActiveTabPayload,
  ViolationsPayload,
} from "../shared/types.ts";

/**
 * Everything the dev server remembers about the pages it has heard from, so a
 * DevTools panel that opens later can render immediately.
 */
export function createA11yState(options: ResolvedA11yOptions) {
  const tabs = new Map<string, { violations: Array<A11yViolation>; currentRoute: string }>();
  let activeTab: ActiveTabPayload | null = null;
  let isScanRunning = false;
  let isConstantScanningEnabled = false;

  return {
    setViolations(payload: ViolationsPayload): void {
      tabs.set(payload.tabId, {
        violations: payload.violations,
        currentRoute: payload.currentRoute,
      });
    },
    setRoute(tabId: string, route: string): void {
      const tab = tabs.get(tabId);
      if (tab) {
        tab.currentRoute = route;
      } else {
        tabs.set(tabId, { violations: [], currentRoute: route });
      }
    },
    setActiveTab(payload: ActiveTabPayload): void {
      // Only an active tab takes over; a tab going inactive does not unset it,
      // so the panel keeps showing the last page the user looked at.
      if (payload.isActive || !activeTab || activeTab.tabId === payload.tabId) {
        activeTab = payload;
      } else {
        activeTab = { ...activeTab, totalTabCount: payload.totalTabCount };
      }
    },
    setScanRunning(running: boolean): void {
      isScanRunning = running;
    },
    setConstantScanningEnabled(enabled: boolean): void {
      isConstantScanningEnabled = enabled;
    },
    /** Number of violations on the page the user is looking at. */
    activeViolationCount(): number {
      const tab = activeTab ? tabs.get(activeTab.tabId) : undefined;
      return tab?.violations.length ?? 0;
    },
    snapshot(): A11yStateSnapshot {
      return {
        options: {
          defaultHighlight: options.defaultHighlight,
          logIssues: options.logIssues,
        },
        tabs: Object.fromEntries(tabs),
        activeTab,
        isScanRunning,
        isConstantScanningEnabled,
      };
    },
  };
}

export type A11yState = ReturnType<typeof createA11yState>;
