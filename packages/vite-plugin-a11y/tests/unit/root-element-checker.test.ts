/**
 * @vitest-environment jsdom
 */
import { beforeEach, describe, expect, it } from "vite-plus/test";
import { DEFAULT_ROOT_SELECTORS } from "../../src/shared/constants.ts";
import { isRootElementSelector } from "../../src/runtime/root-element-checker.ts";

describe("isRootElementSelector", () => {
  beforeEach(() => {
    document.body.innerHTML = `
      <div class="shell">
        <div id="app">
          <main><button class="cta">Go</button></main>
        </div>
      </div>
      <aside id="outside">Outside the app</aside>
    `;
  });

  it("treats <html> and <body> as root elements", () => {
    expect(isRootElementSelector("html", DEFAULT_ROOT_SELECTORS)).toBe(true);
    expect(isRootElementSelector("body", DEFAULT_ROOT_SELECTORS)).toBe(true);
  });

  it("treats the app mount point and its ancestors as root elements", () => {
    expect(isRootElementSelector("#app", DEFAULT_ROOT_SELECTORS)).toBe(true);
    expect(isRootElementSelector(".shell", DEFAULT_ROOT_SELECTORS)).toBe(true);
  });

  it("does not flag elements inside or next to the app", () => {
    expect(isRootElementSelector(".cta", DEFAULT_ROOT_SELECTORS)).toBe(false);
    expect(isRootElementSelector("main", DEFAULT_ROOT_SELECTORS)).toBe(false);
    expect(isRootElementSelector("#outside", DEFAULT_ROOT_SELECTORS)).toBe(false);
  });

  it("honors custom root selectors", () => {
    expect(isRootElementSelector("main", ["main"])).toBe(true);
    expect(isRootElementSelector("#app", ["main"])).toBe(true);
    expect(isRootElementSelector("#app", [".does-not-exist"])).toBe(false);
  });

  it("returns false for missing elements and invalid selectors", () => {
    expect(isRootElementSelector(".missing", DEFAULT_ROOT_SELECTORS)).toBe(false);
    expect(isRootElementSelector("###", DEFAULT_ROOT_SELECTORS)).toBe(false);
  });
});
