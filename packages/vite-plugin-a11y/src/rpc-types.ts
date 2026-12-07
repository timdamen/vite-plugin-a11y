import type { A11yStateSnapshot, ActiveTabPayload, ViolationsPayload } from "./shared/types.ts";

/** Functions the DevTools panel calls on the dev server. */
export interface A11yServerFunctions {
  "vite-a11y:get-state": () => Promise<A11yStateSnapshot>;
  "vite-a11y:connected": () => Promise<void>;
  "vite-a11y:reset": () => Promise<void>;
  "vite-a11y:trigger-scan": () => Promise<void>;
  "vite-a11y:enable-constant-scanning": () => Promise<void>;
  "vite-a11y:disable-constant-scanning": () => Promise<void>;
  "vite-a11y:highlight-element": (selector: string, id?: number, color?: string) => Promise<void>;
  "vite-a11y:unhighlight-element": (selector: string) => Promise<void>;
  "vite-a11y:unhighlight-all": () => Promise<void>;
  "vite-a11y:update-element-id": (selector: string, id: number) => Promise<void>;
  "vite-a11y:remove-element-id-badge": (selector: string) => Promise<void>;
  "vite-a11y:scroll-to-element": (selector: string) => Promise<void>;
}

/** Functions the dev server broadcasts to every connected DevTools panel. */
export interface A11yClientFunctions {
  "vite-a11y:show-violations": (payload: ViolationsPayload) => void;
  "vite-a11y:scan-running": (running: boolean) => void;
  "vite-a11y:constant-scanning-enabled": (enabled: boolean) => void;
  "vite-a11y:route-changed": (payload: { tabId: string; route: string }) => void;
  "vite-a11y:active-tab-changed": (payload: ActiveTabPayload) => void;
}
