/**
 * Framework-agnostic route tracking. Works with any client-side router built
 * on the History API (vue-router, react-router, TanStack Router, SvelteKit…)
 * as well as hash-based routers and plain multi-page apps.
 */

/**
 * Returns the current route. Hash-routed apps (`/#/about`) report the hash
 * path, everything else reports `location.pathname`.
 */
export function getCurrentRoute(): string {
  const { pathname, hash } = window.location;
  if (hash.startsWith("#/")) {
    return hash.slice(1);
  }
  return pathname || "/";
}

/**
 * Calls `onChange` whenever the route changes. Returns a cleanup function.
 */
export function createRouteTracker(onChange: (newRoute: string, oldRoute: string) => void) {
  let current = getCurrentRoute();

  function check(): void {
    const next = getCurrentRoute();
    if (next === current) {
      return;
    }
    const previous = current;
    current = next;
    onChange(next, previous);
  }

  // Assigning to `history` shadows the prototype methods with own
  // properties, so cleanup only has to delete them again.
  history.pushState = function (...args: Parameters<History["pushState"]>) {
    History.prototype.pushState.apply(this, args);
    check();
  };
  history.replaceState = function (...args: Parameters<History["replaceState"]>) {
    History.prototype.replaceState.apply(this, args);
    check();
  };

  window.addEventListener("popstate", check);
  window.addEventListener("hashchange", check);

  return function cleanup(): void {
    Reflect.deleteProperty(history, "pushState");
    Reflect.deleteProperty(history, "replaceState");
    window.removeEventListener("popstate", check);
    window.removeEventListener("hashchange", check);
  };
}
