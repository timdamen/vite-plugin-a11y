import type axe from "axe-core";
import type { ImpactColors } from "./types.ts";

export const IMPACT_LEVELS: ReadonlyArray<NonNullable<axe.ImpactValue>> = [
  "critical",
  "serious",
  "moderate",
  "minor",
] as const;

export const IMPACT_COLORS: Record<NonNullable<axe.ImpactValue>, ImpactColors> = {
  critical: {
    light: { bg: "#fef2f2", text: "#dc2626" },
    dark: { bg: "#450a0a", text: "#fca5a5" },
  },
  serious: {
    light: { bg: "#fff7ed", text: "#ea580c" },
    dark: { bg: "#431407", text: "#fdba74" },
  },
  moderate: {
    light: { bg: "#fefce8", text: "#ca8a04" },
    dark: { bg: "#422006", text: "#fcd34d" },
  },
  minor: {
    light: { bg: "#f3f4f6", text: "#6b7280" },
    dark: { bg: "#374151", text: "#d1d5db" },
  },
} as const;

/**
 * DOM events that trigger accessibility scans.
 * These are the most optimal and minimal events needed for constant scanning.
 */
export const SCAN_EVENTS = [
  // User interactions that commonly trigger DOM changes
  "click", // Buttons, links, toggles, accordions
  "input", // Form field changes
  "change", // Select dropdowns, checkboxes, radio buttons
  "submit", // Form submissions

  // Keyboard navigation
  "keydown", // Keyboard interactions (Enter, Space, Escape, Tab, etc.)

  // Layout changes
  "resize", // Window/viewport changes
  "scroll", // Lazy-loaded content, infinite scroll
] as const;

/**
 * Debounce delay in milliseconds for scan operations.
 * Waits this long after the last event before triggering a scan.
 */
export const DEBOUNCE_DELAY = 500;

/**
 * Prefix for the custom events sent over Vite's HMR socket between the
 * dev server and the in-page runtime.
 */
export const HMR_EVENT_PREFIX = "vite-a11y";

/** Events the in-page runtime sends to the dev server. */
export const RUNTIME_EVENTS = {
  SCAN_RUNNING: "scanRunning",
  SHOW_VIOLATIONS: "showViolations",
  CONSTANT_SCANNING_ENABLED: "constantScanningEnabled",
  ROUTE_CHANGED: "routeChanged",
  ACTIVE_TAB_CHANGED: "activeTabChanged",
} as const;

/** Commands the dev server sends to the in-page runtime. */
export const SERVER_EVENTS = {
  CONNECTED: "connected",
  ENABLE_CONSTANT_SCANNING: "enableConstantScanning",
  DISABLE_CONSTANT_SCANNING: "disableConstantScanning",
  TRIGGER_SCAN: "triggerScan",
  RESET: "reset",
  HIGHLIGHT_ELEMENT: "highlightElement",
  UNHIGHLIGHT_ELEMENT: "unhighlightElement",
  UNHIGHLIGHT_ALL: "unhighlightAll",
  UPDATE_ELEMENT_ID: "updateElementId",
  REMOVE_ELEMENT_ID_BADGE: "removeElementIdBadge",
  SCROLL_TO_ELEMENT: "scrollToElement",
} as const;

/**
 * sessionStorage key holding a tab's id. The page writes it; a panel embedded
 * in that page reads it to know which tab it belongs to.
 */
export const TAB_ID_STORAGE_KEY = "vite-a11y-tab-id";

/** Namespace for DevTools RPC functions. */
export const RPC_NAMESPACE = "vite-a11y";

/** Route the DevTools panel is served from. */
export const DEVTOOLS_UI_BASE = "/__vite-a11y/";

/** Dock entry id in Vite DevTools. */
export const DOCK_ID = "vite-plugin-a11y";

/** Public id of the virtual module that boots the in-page runtime. */
export const VIRTUAL_RUNTIME_ID = "virtual:vite-plugin-a11y/runtime";

/**
 * Elements that wrap the whole app. A violation on one of these (or on an
 * ancestor) cannot be highlighted usefully.
 */
export const DEFAULT_ROOT_SELECTORS = [
  "#app",
  "#root",
  "#__nuxt",
  "#__next",
  "#svelte",
  "[data-v-app]",
] as const;

/** Selectors axe never scans: DevTools chrome and our own highlight badges. */
export const AXE_EXCLUDE_SELECTORS = [
  "#__vite_a11y_badge_container__",
  "devframes-dock-embedded",
  "vite-devtools-dock-embedded",
  '[id^="vite-devtools"]',
  '[id^="__vite-devtools"]',
] as const;
