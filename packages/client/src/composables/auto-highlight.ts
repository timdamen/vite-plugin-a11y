import { watch } from "vue";
import { IMPACT_COLORS } from "../../../vite-plugin-a11y/src/shared/constants.ts";
import { isDark } from "./dark.ts";
import { clearAllPinned, isElementPinned, pinElement } from "./pinned-elements.ts";
import { axeViolations, currentRoute, defaultHighlight, highlightElement } from "./rpc.ts";
import { getNodeSelector } from "./selector.ts";

let isInitialized = false;

/**
 * When the `defaultHighlight` plugin option is on, pins and highlights every
 * violation on the current page as soon as results arrive.
 */
export function initAutoHighlight(): void {
  if (isInitialized) {
    return;
  }
  isInitialized = true;

  watch(
    [axeViolations, currentRoute, defaultHighlight],
    ([violations, route, enabled]) => {
      if (!enabled || violations.length === 0) {
        return;
      }

      clearAllPinned();

      for (const violation of violations) {
        if (violation.route !== route) {
          continue;
        }
        for (const node of violation.nodes) {
          const selector = getNodeSelector(node);
          if (node.isRoot || isElementPinned(selector)) {
            continue;
          }

          const id = pinElement(selector);
          const colors = IMPACT_COLORS[violation.impact ?? "moderate"];
          highlightElement(selector, id, isDark.value ? colors.dark.text : colors.light.text);
        }
      }
    },
    { immediate: true },
  );
}
