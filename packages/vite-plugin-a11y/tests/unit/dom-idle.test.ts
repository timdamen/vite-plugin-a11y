/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { waitForDomIdle } from "../../src/runtime/dom-idle.ts";

describe("waitForDomIdle", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("resolves after the quiet period when nothing changes", async () => {
    vi.useFakeTimers();
    const done = vi.fn();
    void waitForDomIdle(100, 1000).then(done);

    await vi.advanceTimersByTimeAsync(99);
    expect(done).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(1);
    expect(done).toHaveBeenCalledOnce();
  });

  it("waits while the DOM keeps changing", async () => {
    const start = Date.now();
    const interval = setInterval(() => document.body.append(document.createElement("p")), 20);
    setTimeout(() => clearInterval(interval), 150);

    await waitForDomIdle(60, 2000);

    expect(Date.now() - start).toBeGreaterThanOrEqual(150);
    expect(Date.now() - start).toBeLessThan(1000);
  });

  it("gives up after the timeout if the DOM never settles", async () => {
    const start = Date.now();
    const interval = setInterval(() => document.body.append(document.createElement("p")), 10);

    await waitForDomIdle(100, 250);
    clearInterval(interval);

    expect(Date.now() - start).toBeGreaterThanOrEqual(240);
    expect(Date.now() - start).toBeLessThan(600);
  });
});
