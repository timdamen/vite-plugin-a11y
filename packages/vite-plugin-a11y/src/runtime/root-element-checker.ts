/**
 * Checks whether a selector targets a root-level element: `<html>`, `<body>`,
 * or anything that wraps the app's mount point. Those are too broad to be
 * useful for highlighting, so the DevTools panel skips them.
 */
export function isRootElementSelector(
  selector: string,
  rootSelectors: ReadonlyArray<string>,
): boolean {
  try {
    const element = document.querySelector(selector);
    if (!element) {
      return false;
    }

    if (element === document.documentElement || element === document.body) {
      return true;
    }

    return rootSelectors.some((rootSelector) => {
      const root = document.querySelector(rootSelector);
      return !!root && element.contains(root);
    });
  } catch {
    // If querySelector fails (invalid selector), assume it's not a root element
    return false;
  }
}
