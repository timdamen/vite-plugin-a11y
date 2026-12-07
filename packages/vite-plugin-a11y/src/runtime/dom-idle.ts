/**
 * Resolves once the DOM has stopped changing for `quietMs`, or after
 * `timeoutMs` at the latest. Used to scan a page only after the framework has
 * finished rendering it, without hooking into any framework lifecycle.
 */
export function waitForDomIdle(quietMs = 150, timeoutMs = 2000): Promise<void> {
  return new Promise((resolve) => {
    if (typeof MutationObserver === "undefined" || !document.body) {
      setTimeout(resolve, quietMs);
      return;
    }

    let quietTimer: ReturnType<typeof setTimeout>;

    const observer = new MutationObserver(() => {
      clearTimeout(quietTimer);
      quietTimer = setTimeout(done, quietMs);
    });

    const maxTimer = setTimeout(done, timeoutMs);

    function done(): void {
      clearTimeout(quietTimer);
      clearTimeout(maxTimer);
      observer.disconnect();
      resolve();
    }

    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      characterData: true,
    });
    quietTimer = setTimeout(done, quietMs);
  });
}
