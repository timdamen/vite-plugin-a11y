import { useDark } from "@vueuse/core";

/** Follows the system color scheme, like the DevTools dock around the panel. */
export const isDark = useDark({ storageKey: null });
