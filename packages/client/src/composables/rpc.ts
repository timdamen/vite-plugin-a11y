import type { DevToolsRpcClient } from "@vitejs/devtools-kit/client";
import type {
  A11yClientFunctions,
  A11yServerFunctions,
} from "../../../vite-plugin-a11y/src/rpc-types.ts";
import type { A11yViolation } from "../../../vite-plugin-a11y/src/shared/types.ts";
import { getDevToolsRpcClient } from "@vitejs/devtools-kit/client";
import { computed, reactive, ref } from "vue";
import { TAB_ID_STORAGE_KEY } from "../../../vite-plugin-a11y/src/shared/constants.ts";

// State per browser tab of the inspected app
const violationsByTab = reactive(new Map<string, Array<A11yViolation>>());
const routeByTab = reactive(new Map<string, string>());
const scanRunningByTab = reactive(new Map<string, boolean>());
const constantScanningByTab = reactive(new Map<string, boolean>());

/**
 * In the embedded dock the panel is an iframe inside the app's own page, so
 * it belongs to exactly one tab: the one whose id that page stored. Opened as
 * a standalone DevTools window there is no such page and this is `null`.
 */
function readEmbeddingTabId(): string | null {
  try {
    if (window.parent === window) {
      return null;
    }
    return window.parent.sessionStorage.getItem(TAB_ID_STORAGE_KEY);
  } catch {
    // Cross-origin parent: not embedded in the app
    return null;
  }
}

const embeddingTabId = readEmbeddingTabId();

/**
 * The tab whose results are shown. Fixed when embedded in a page; otherwise
 * it follows whichever tab the user focused last.
 */
export const currentActiveTabId = ref(embeddingTabId ?? "");
export const totalTabCount = ref(1);
export const isConnected = ref(false);
export const connectionError = ref<string | null>(null);
export const isScanRunning = computed({
  get: () => scanRunningByTab.get(currentActiveTabId.value) ?? false,
  set: (running) => {
    if (currentActiveTabId.value) {
      scanRunningByTab.set(currentActiveTabId.value, running);
    }
  },
});
export const isConstantScanningEnabled = computed(
  () => constantScanningByTab.get(currentActiveTabId.value) ?? false,
);
export const isRouteChangeScan = ref(false);
export const defaultHighlight = ref(false);

/** Violations of the tab the user is looking at. */
export const axeViolations = computed(() => violationsByTab.get(currentActiveTabId.value) ?? []);

/** Route of the tab the user is looking at. */
export const currentRoute = computed(() => routeByTab.get(currentActiveTabId.value) ?? "/");

const routeChangeListeners = new Set<() => void>();

/** Runs `listener` when the inspected page navigates. */
export function onRouteChange(listener: () => void): void {
  routeChangeListeners.add(listener);
}

/** The DevTools RPC client, narrowed to this plugin's own functions. */
interface A11yRpc {
  call: <K extends keyof A11yServerFunctions>(
    name: K,
    ...args: Parameters<A11yServerFunctions[K]>
  ) => ReturnType<A11yServerFunctions[K]>;
  on: <K extends keyof A11yClientFunctions>(name: K, handler: A11yClientFunctions[K]) => void;
}

function createA11yRpc(client: DevToolsRpcClient): A11yRpc {
  return {
    call: (name, ...args) => (client.call as (...a: Array<unknown>) => never)(name, ...args),
    on: (name, handler) => {
      client.client.register({ name, type: "event", handler } as never);
    },
  };
}

let rpc: A11yRpc | undefined;

function setActiveTab(tabId: string, isActive: boolean): void {
  if (embeddingTabId) {
    return;
  }
  // A tab that loses focus stays selected until another one takes over, so the
  // panel keeps showing the page the user last looked at.
  if (isActive || !currentActiveTabId.value) {
    currentActiveTabId.value = tabId;
  }
}

/** Connects to the dev server and starts listening for scan results. */
export async function connect(): Promise<void> {
  try {
    rpc = createA11yRpc(await getDevToolsRpcClient());

    rpc.on("vite-a11y:show-violations", (payload) => {
      violationsByTab.set(payload.tabId, payload.violations);
      routeByTab.set(payload.tabId, payload.currentRoute);
      if (!currentActiveTabId.value) {
        currentActiveTabId.value = payload.tabId;
      }
    });
    rpc.on("vite-a11y:scan-running", ({ tabId, value }) => {
      scanRunningByTab.set(tabId, value);
    });
    rpc.on("vite-a11y:constant-scanning-enabled", ({ tabId, value }) => {
      constantScanningByTab.set(tabId, value);
    });
    rpc.on("vite-a11y:route-changed", ({ tabId, route }) => {
      const previous = routeByTab.get(tabId);
      routeByTab.set(tabId, route);
      if (tabId !== currentActiveTabId.value || previous === undefined || previous === route) {
        return;
      }
      // A scan of the new page is on its way: show the loading state now.
      isRouteChangeScan.value = true;
      isScanRunning.value = true;
      for (const listener of routeChangeListeners) {
        listener();
      }
    });
    rpc.on("vite-a11y:active-tab-changed", (payload) => {
      setActiveTab(payload.tabId, payload.isActive);
      totalTabCount.value = payload.totalTabCount;
    });

    // Render what the server already knows, then ask the page for a fresh scan.
    const state = await rpc.call("vite-a11y:get-state");
    defaultHighlight.value = state.options.defaultHighlight;
    for (const [tabId, tab] of Object.entries(state.tabs)) {
      violationsByTab.set(tabId, tab.violations);
      routeByTab.set(tabId, tab.currentRoute);
      constantScanningByTab.set(tabId, tab.isConstantScanningEnabled);
    }
    if (state.activeTab) {
      setActiveTab(state.activeTab.tabId, true);
      totalTabCount.value = state.activeTab.totalTabCount;
    }

    isConnected.value = true;
    await rpc.call("vite-a11y:connected", targetTab());
  } catch (error) {
    connectionError.value = error instanceof Error ? error.message : String(error);
  }
}

/** The tab commands are sent to; `null` (every tab) until one is known. */
function targetTab(): string | null {
  return currentActiveTabId.value || null;
}

function fire(run: (client: A11yRpc) => Promise<unknown>): void {
  if (!rpc) {
    return;
  }
  run(rpc).catch(() => {});
}

export function enableConstantScanning(): void {
  fire((client) => client.call("vite-a11y:enable-constant-scanning", targetTab()));
}

export function disableConstantScanning(): void {
  fire((client) => client.call("vite-a11y:disable-constant-scanning", targetTab()));
}

export function triggerScan(): void {
  fire((client) => client.call("vite-a11y:trigger-scan", targetTab()));
}

export function resetViolations(): void {
  fire((client) => client.call("vite-a11y:reset", targetTab()));
}

export function highlightElement(selector: string, id?: number, color?: string): void {
  fire((client) => client.call("vite-a11y:highlight-element", targetTab(), selector, id, color));
}

export function unhighlightElement(selector: string): void {
  fire((client) => client.call("vite-a11y:unhighlight-element", targetTab(), selector));
}

export function unhighlightAll(): void {
  fire((client) => client.call("vite-a11y:unhighlight-all", targetTab()));
}

export function updateElementId(selector: string, id: number): void {
  fire((client) => client.call("vite-a11y:update-element-id", targetTab(), selector, id));
}

export function removeElementIdBadge(selector: string): void {
  fire((client) => client.call("vite-a11y:remove-element-id-badge", targetTab(), selector));
}

export function scrollToElement(selector: string): void {
  fire((client) => client.call("vite-a11y:scroll-to-element", targetTab(), selector));
}
