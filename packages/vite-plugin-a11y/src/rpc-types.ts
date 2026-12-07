import type {
  A11yStateSnapshot,
  ActiveTabPayload,
  TabFlagPayload,
  ViolationsPayload,
} from "./shared/types.ts";

/**
 * The browser tab of the app a command is meant for, or `null` for every tab.
 * A panel embedded in a page always targets that page.
 */
export type TargetTab = string | null;

/** Functions the DevTools panel calls on the dev server. */
export interface A11yServerFunctions {
  "vite-a11y:get-state": () => Promise<A11yStateSnapshot>;
  "vite-a11y:connected": (tab: TargetTab) => Promise<void>;
  "vite-a11y:reset": (tab: TargetTab) => Promise<void>;
  "vite-a11y:trigger-scan": (tab: TargetTab) => Promise<void>;
  "vite-a11y:enable-constant-scanning": (tab: TargetTab) => Promise<void>;
  "vite-a11y:disable-constant-scanning": (tab: TargetTab) => Promise<void>;
  "vite-a11y:highlight-element": (
    tab: TargetTab,
    selector: string,
    id?: number,
    color?: string,
  ) => Promise<void>;
  "vite-a11y:unhighlight-element": (tab: TargetTab, selector: string) => Promise<void>;
  "vite-a11y:unhighlight-all": (tab: TargetTab) => Promise<void>;
  "vite-a11y:update-element-id": (tab: TargetTab, selector: string, id: number) => Promise<void>;
  "vite-a11y:remove-element-id-badge": (tab: TargetTab, selector: string) => Promise<void>;
  "vite-a11y:scroll-to-element": (tab: TargetTab, selector: string) => Promise<void>;
}

/** Functions the dev server broadcasts to every connected DevTools panel. */
export interface A11yClientFunctions {
  "vite-a11y:show-violations": (payload: ViolationsPayload) => void;
  "vite-a11y:scan-running": (payload: TabFlagPayload) => void;
  "vite-a11y:constant-scanning-enabled": (payload: TabFlagPayload) => void;
  "vite-a11y:route-changed": (payload: { tabId: string; route: string }) => void;
  "vite-a11y:active-tab-changed": (payload: ActiveTabPayload) => void;
}
