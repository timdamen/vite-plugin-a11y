import { a11y } from "./plugin.ts";

export { a11y };
export default a11y;

export type { A11yPluginOptions } from "./options.ts";
export type { A11yClientFunctions, A11yServerFunctions } from "./rpc-types.ts";
export type {
  A11yViolation,
  A11yViolationNode,
  ActiveTabPayload,
  ViolationsPayload,
} from "./shared/types.ts";
