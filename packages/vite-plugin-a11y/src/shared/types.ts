import type axe from "axe-core";

export interface A11yViolationNode {
  target: axe.NodeResult["target"];
  html: string;
  failureSummary: string | undefined;
  /**
   * True when the node is a root-level element (`<html>`, `<body>`, the app
   * mount point) that is too broad to highlight.
   */
  isRoot?: boolean;
}

export interface A11yViolation {
  id: string;
  impact: axe.ImpactValue | undefined;
  help: string;
  helpUrl: string;
  description: string;
  nodes: Array<A11yViolationNode>;
  tags: Array<axe.TagValue>;
  timestamp: number;
  route?: string;
}

export type ViolationsByImpact = Record<NonNullable<axe.ImpactValue>, Array<A11yViolation>>;

export type WcagLevel = "all" | "A" | "AA" | "AAA";

export interface ImpactColorSet {
  bg: string;
  text: string;
}

export interface ImpactColors {
  light: ImpactColorSet;
  dark: ImpactColorSet;
}

export interface ImpactStat {
  impact: NonNullable<axe.ImpactValue>;
  count: number;
  elementsCount: number;
  colors: ImpactColors;
}

/**
 * Window interface with exposed a11y testing functions
 */
export interface A11yWindow extends Window {
  __vite_a11y_run__?: () => Promise<void>;
  __vite_a11y_initialized__?: boolean;
}

export interface ViolationsPayload {
  violations: Array<A11yViolation>;
  currentRoute: string;
  tabId: string;
}

export interface ActiveTabPayload {
  tabId: string;
  isActive: boolean;
  totalTabCount: number;
}

/** A per-tab on/off state reported by the page (scan running, auto-scan enabled). */
export interface TabFlagPayload {
  tabId: string;
  value: boolean;
}

/**
 * A command from the DevTools panel to the page. `tabId` names the tab it is
 * meant for; `null` addresses every open tab.
 */
export interface PageCommand<T = unknown> {
  tabId: string | null;
  payload: T;
}

/** Everything the server knows about one browser tab of the app. */
export interface A11yTabState {
  violations: Array<A11yViolation>;
  currentRoute: string;
  isScanRunning: boolean;
  isConstantScanningEnabled: boolean;
}

export interface HighlightPayload {
  selector: string;
  id?: number;
  color?: string;
}

export interface ElementIdPayload {
  selector: string;
  id: number;
}

/**
 * Options the in-page runtime needs. Must stay JSON-serializable: it is
 * inlined into the virtual runtime entry.
 */
export interface A11yRuntimeConfig {
  axe?: {
    options?: axe.Spec;
    runOptions?: axe.RunOptions;
  };
  logIssues: boolean;
  rootSelectors: Array<string>;
}

/** Options exposed to the DevTools panel. */
export interface A11yClientOptions {
  defaultHighlight: boolean;
  logIssues: boolean;
}

/** Snapshot of everything the server knows, for a panel that just connected. */
export interface A11yStateSnapshot {
  options: A11yClientOptions;
  tabs: Record<string, A11yTabState>;
  activeTab: ActiveTabPayload | null;
}
