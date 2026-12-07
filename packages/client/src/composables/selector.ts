import type { A11yViolationNode } from "../../../vite-plugin-a11y/src/shared/types.ts";

/** The selector the page uses to find a violation's element. */
export function getNodeSelector(node: A11yViolationNode): string {
  return Array.isArray(node.target) ? node.target.join(" ") : String(node.target);
}

/** The selector as shown to the user, with shadow DOM / frame boundaries marked. */
export function formatNodeSelector(node: A11yViolationNode): string {
  return node.target.map((part) => (Array.isArray(part) ? part.join(" > ") : part)).join(" > ");
}
