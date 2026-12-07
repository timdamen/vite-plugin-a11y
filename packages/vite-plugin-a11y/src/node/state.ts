import type { ResolvedA11yOptions } from "../options.ts";
import type {
  A11yStateSnapshot,
  A11yTabState,
  ActiveTabPayload,
  ViolationsPayload,
} from "../shared/types.ts";

/**
 * Everything the dev server remembers about the pages it has heard from, so a
 * DevTools panel that opens later can render immediately.
 */
export function createA11yState(options: ResolvedA11yOptions) {
  const tabs = new Map<string, A11yTabState>();
  let activeTab: ActiveTabPayload | null = null;

  function tab(tabId: string): A11yTabState {
    let state = tabs.get(tabId);
    if (!state) {
      state = {
        violations: [],
        currentRoute: "/",
        isScanRunning: false,
        isConstantScanningEnabled: false,
      };
      tabs.set(tabId, state);
    }
    return state;
  }

  return {
    setViolations(payload: ViolationsPayload): void {
      const state = tab(payload.tabId);
      state.violations = payload.violations;
      state.currentRoute = payload.currentRoute;
    },
    setRoute(tabId: string, route: string): void {
      tab(tabId).currentRoute = route;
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
    setScanRunning(tabId: string, running: boolean): void {
      tab(tabId).isScanRunning = running;
    },
    setConstantScanningEnabled(tabId: string, enabled: boolean): void {
      tab(tabId).isConstantScanningEnabled = enabled;
    },
    /** Number of violations on the page the user is looking at. */
    activeViolationCount(): number {
      const state = activeTab ? tabs.get(activeTab.tabId) : undefined;
      return state?.violations.length ?? 0;
    },
    snapshot(): A11yStateSnapshot {
      return {
        options: {
          defaultHighlight: options.defaultHighlight,
          logIssues: options.logIssues,
        },
        tabs: Object.fromEntries(tabs),
        activeTab,
      };
    },
  };
}

export type A11yState = ReturnType<typeof createA11yState>;
