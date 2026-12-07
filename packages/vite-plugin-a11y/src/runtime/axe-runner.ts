import axeModule from "axe-core";
import type Axe from "axe-core";
import type { RunOptions, Spec } from "axe-core";
import { AXE_EXCLUDE_SELECTORS } from "../shared/constants.ts";

/**
 * Configuration for the axe runner
 */
export interface AxeRunnerConfig {
  options?: Spec;
  runOptions?: RunOptions;
}

/**
 * Creates an axe runner that executes accessibility scans
 */
export function createAxeRunner(
  config: AxeRunnerConfig | undefined,
  onScanStateChange: (isRunning: boolean) => void,
) {
  let isScanRunning = false;

  // axe-core is a UMD bundle: depending on how it was loaded it is either the
  // module's default export or a global it defined on `window`.
  const axe: typeof Axe = axeModule ?? (window as unknown as { axe: typeof Axe }).axe;

  // Configure axe with provided options
  if (config?.options) {
    axe.configure(config.options);
  }

  /**
   * Runs an accessibility scan on the document.
   * Enforces a minimum duration to prevent UI flickering.
   * Returns `null` when a scan is already running.
   */
  async function run(): Promise<Array<Axe.Result> | null> {
    if (isScanRunning) {
      return null;
    }

    isScanRunning = true;
    onScanStateChange(true);

    // Track start time to enforce minimum scan duration
    const startTime = Date.now();
    const MIN_SCAN_DURATION = 500; // 500ms minimum - ensures skeleton loader is visible

    try {
      const result = await new Promise<Axe.AxeResults>((resolve, reject) => {
        axe.run(
          {
            // Exclude Vite DevTools chrome and our own highlight badges
            exclude: [...AXE_EXCLUDE_SELECTORS],
          },
          {
            elementRef: true,
            ...config?.runOptions,
          },
          (error, results) => {
            if (error) {
              reject(error);
            } else {
              resolve(results);
            }
          },
        );
      });

      // Ensure minimum scan duration
      const elapsed = Date.now() - startTime;
      if (elapsed < MIN_SCAN_DURATION) {
        await new Promise((resolve) => setTimeout(resolve, MIN_SCAN_DURATION - elapsed));
      }

      return result.violations;
    } catch (error) {
      console.error("Axe scan failed:", error);
      return [];
    } finally {
      isScanRunning = false;
      onScanStateChange(false);
    }
  }

  return {
    run,
  };
}
