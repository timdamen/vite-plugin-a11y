import type { A11yViolation } from "../../src/shared/types.ts";
import { describe, expect, it } from "vite-plus/test";
import { createA11yState } from "../../src/node/state.ts";
import { resolveOptions } from "../../src/options.ts";

function violation(id: string, route: string): A11yViolation {
  return {
    id,
    impact: "serious",
    help: id,
    helpUrl: `https://example.com/${id}`,
    description: id,
    nodes: [],
    tags: [],
    timestamp: 0,
    route,
  };
}

function createState() {
  return createA11yState(resolveOptions({ defaultHighlight: true }, "serve"));
}

describe("createA11yState", () => {
  it("starts empty and exposes the panel options", () => {
    expect(createState().snapshot()).toEqual({
      options: { defaultHighlight: true, logIssues: true },
      tabs: {},
      activeTab: null,
    });
  });

  it("stores violations and routes per tab", () => {
    const state = createState();
    state.setViolations({
      tabId: "a",
      currentRoute: "/",
      violations: [violation("image-alt", "/")],
    });
    state.setViolations({ tabId: "b", currentRoute: "/about", violations: [] });

    const { tabs } = state.snapshot();
    expect(tabs.a?.violations).toHaveLength(1);
    expect(tabs.a?.currentRoute).toBe("/");
    expect(tabs.b?.currentRoute).toBe("/about");
  });

  it("updates the route of a known tab and creates unknown ones", () => {
    const state = createState();
    state.setViolations({ tabId: "a", currentRoute: "/", violations: [violation("label", "/")] });
    state.setRoute("a", "/contact");
    state.setRoute("new", "/pricing");

    const { tabs } = state.snapshot();
    expect(tabs.a).toMatchObject({ currentRoute: "/contact" });
    expect(tabs.a?.violations).toHaveLength(1);
    expect(tabs.new).toMatchObject({ violations: [], currentRoute: "/pricing" });
  });

  it("keeps showing the last active tab when it loses focus", () => {
    const state = createState();
    state.setActiveTab({ tabId: "a", isActive: true, totalTabCount: 1 });
    state.setActiveTab({ tabId: "b", isActive: false, totalTabCount: 2 });

    expect(state.snapshot().activeTab).toEqual({ tabId: "a", isActive: true, totalTabCount: 2 });

    state.setActiveTab({ tabId: "b", isActive: true, totalTabCount: 2 });
    expect(state.snapshot().activeTab?.tabId).toBe("b");
  });

  it("counts violations of the active tab only", () => {
    const state = createState();
    expect(state.activeViolationCount()).toBe(0);

    state.setViolations({ tabId: "a", currentRoute: "/", violations: [violation("label", "/")] });
    state.setViolations({
      tabId: "b",
      currentRoute: "/",
      violations: [violation("label", "/"), violation("image-alt", "/")],
    });
    state.setActiveTab({ tabId: "b", isActive: true, totalTabCount: 2 });

    expect(state.activeViolationCount()).toBe(2);
  });

  it("tracks scan and auto-scan flags per tab", () => {
    const state = createState();
    state.setScanRunning("a", true);
    state.setConstantScanningEnabled("b", true);

    const { tabs } = state.snapshot();
    expect(tabs.a).toMatchObject({ isScanRunning: true, isConstantScanningEnabled: false });
    expect(tabs.b).toMatchObject({ isScanRunning: false, isConstantScanningEnabled: true });
  });
});
