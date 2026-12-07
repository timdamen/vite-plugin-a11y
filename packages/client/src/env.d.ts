/// <reference types="vite/client" />

// Lets the type-aware linter resolve single-file components. `vue-tsc` (the
// `typecheck` script) does the real type checking of `.vue` files.
declare module "*.vue" {
  import type { DefineComponent } from "vue";

  const component: DefineComponent<object, object, unknown>;
  export default component;
}
