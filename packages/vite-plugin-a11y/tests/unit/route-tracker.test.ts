/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { createRouteTracker, getCurrentRoute } from "../../src/runtime/route-tracker.ts";

describe("route-tracker", () => {
  let cleanup: (() => void) | undefined;

  beforeEach(() => {
    history.replaceState(null, "", "/");
  });

  afterEach(() => {
    cleanup?.();
    cleanup = undefined;
  });

  describe("getCurrentRoute", () => {
    it("returns the pathname", () => {
      history.replaceState(null, "", "/about?tab=team");
      expect(getCurrentRoute()).toBe("/about");
    });

    it("returns the hash path for hash-routed apps", () => {
      history.replaceState(null, "", "/#/contact");
      expect(getCurrentRoute()).toBe("/contact");
    });

    it("ignores in-page anchors", () => {
      history.replaceState(null, "", "/docs#installation");
      expect(getCurrentRoute()).toBe("/docs");
    });
  });

  describe("createRouteTracker", () => {
    it("reports pushState navigations", () => {
      const onChange = vi.fn();
      cleanup = createRouteTracker(onChange);

      history.pushState(null, "", "/about");

      expect(onChange).toHaveBeenCalledExactlyOnceWith("/about", "/");
    });

    it("reports replaceState navigations", () => {
      const onChange = vi.fn();
      cleanup = createRouteTracker(onChange);

      history.replaceState(null, "", "/contact");

      expect(onChange).toHaveBeenCalledExactlyOnceWith("/contact", "/");
    });

    it("reports back/forward navigations", () => {
      const onChange = vi.fn();
      cleanup = createRouteTracker(onChange);

      history.pushState(null, "", "/about");
      onChange.mockClear();
      // jsdom does not navigate on history.back(); simulate what the browser does
      Reflect.deleteProperty(history, "replaceState");
      history.replaceState(null, "", "/");
      window.dispatchEvent(new PopStateEvent("popstate"));

      expect(onChange).toHaveBeenCalledExactlyOnceWith("/", "/about");
    });

    it("does not report query-only changes", () => {
      const onChange = vi.fn();
      cleanup = createRouteTracker(onChange);

      history.pushState(null, "", "/?page=2");

      expect(onChange).not.toHaveBeenCalled();
    });

    it("stops reporting after cleanup and restores the History API", () => {
      const onChange = vi.fn();
      createRouteTracker(onChange)();

      history.pushState(null, "", "/about");

      expect(onChange).not.toHaveBeenCalled();
      expect(Object.hasOwn(history, "pushState")).toBe(false);
      expect(Object.hasOwn(history, "replaceState")).toBe(false);
    });
  });
});
