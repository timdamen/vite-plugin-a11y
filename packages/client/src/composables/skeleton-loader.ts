import { ref, watch } from "vue";
import { axeViolations, isRouteChangeScan, isScanRunning } from "./rpc.ts";

const MINIMUM_SKELETON_TIME = 600;

/**
 * Shows a loading skeleton for the first scan and for scans caused by a route
 * change, but not for background auto-scans (which would make the list flicker).
 */
export function useSkeletonLoader() {
  const isShowingSkeleton = ref(true);
  let isInitialLoad = true;
  let skeletonTimer: ReturnType<typeof setTimeout> | undefined;
  let skeletonStartTime = Date.now();

  function hideSoon(): void {
    clearTimeout(skeletonTimer);
    const remaining = Math.max(0, MINIMUM_SKELETON_TIME - (Date.now() - skeletonStartTime));
    skeletonTimer = setTimeout(() => {
      isShowingSkeleton.value = false;
      isRouteChangeScan.value = false;
    }, remaining);
  }

  watch(isScanRunning, (running) => {
    if (running && (isRouteChangeScan.value || isInitialLoad)) {
      isShowingSkeleton.value = true;
      skeletonStartTime = Date.now();
      clearTimeout(skeletonTimer);
      isInitialLoad = false;
    } else if (!running && isShowingSkeleton.value) {
      hideSoon();
    }
  });

  // Results can arrive without a scan-state change (e.g. from the server cache)
  watch(axeViolations, () => {
    if (!isScanRunning.value && isShowingSkeleton.value) {
      hideSoon();
    }
  });

  // Never leave the skeleton up if no page answers at all
  skeletonTimer = setTimeout(() => {
    if (!isScanRunning.value) {
      isShowingSkeleton.value = false;
    }
  }, 4000);

  return { isShowingSkeleton };
}
