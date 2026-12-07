import type { PluginWithDevTools } from "@vitejs/devtools-kit";
import type { ResolvedConfig, UserConfig, ViteDevServer } from "vite";
import type { A11yPluginOptions, ResolvedA11yOptions } from "./options.ts";
import type { A11yClientFunctions, TargetTab } from "./rpc-types.ts";
import type {
  A11yRuntimeConfig,
  ActiveTabPayload,
  ElementIdPayload,
  HighlightPayload,
  PageCommand,
  TabFlagPayload,
  ViolationsPayload,
} from "./shared/types.ts";
import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { defineRpcFunction } from "@vitejs/devtools-kit";
import { createBuildReport } from "./node/build-report.ts";
import { createA11yState } from "./node/state.ts";
import { resolveOptions } from "./options.ts";
import {
  DEVTOOLS_UI_BASE,
  DOCK_ID,
  HMR_EVENT_PREFIX,
  RPC_NAMESPACE,
  RUNTIME_EVENTS,
  SERVER_EVENTS,
  VIRTUAL_RUNTIME_ID,
} from "./shared/constants.ts";

const RESOLVED_VIRTUAL_RUNTIME_ID = `\0${VIRTUAL_RUNTIME_ID}`;
const HERE = import.meta.dirname;

/** Set this to a URL (e.g. `http://localhost:3030`) to proxy the panel to a dev server while working on it. */
const CLIENT_DEV_URL = process.env.VITE_A11Y_CLIENT_DEV_URL;

/** The slice of the DevTools RPC host this plugin uses, without the global name registry. */
interface LooseRpcHost {
  broadcast: (options: {
    method: string;
    args: Array<unknown>;
    optional?: boolean;
    event?: boolean;
  }) => Promise<void>;
  register: (fn: unknown) => void;
}

function firstExisting(candidates: Array<string>): string | undefined {
  return candidates.find((candidate) => existsSync(candidate));
}

/** The in-page runtime: bundled next to this file when published, TypeScript source otherwise. */
function resolveRuntimeEntry(): { path: string; isSource: boolean } {
  const built = firstExisting([resolve(HERE, "runtime.mjs")]);
  if (built) {
    return { path: built, isSource: false };
  }
  return { path: resolve(HERE, "runtime/index.ts"), isSource: true };
}

/** The built DevTools panel. */
function resolveClientDist(): string | undefined {
  return firstExisting([resolve(HERE, "../dist-client"), resolve(HERE, "../../dist-client")]);
}

function toFsUrl(path: string): string {
  const normalized = path.replaceAll("\\", "/");
  return `/@fs/${normalized.replace(/^\//, "")}`;
}

/**
 * Real-time accessibility feedback inside Vite DevTools, powered by axe-core.
 *
 * @example
 * ```ts
 * // vite.config.ts
 * import a11y from 'vite-plugin-a11y'
 *
 * export default defineConfig({
 *   devtools: true,
 *   plugins: [a11y()],
 * })
 * ```
 */
export function a11y(userOptions: A11yPluginOptions = {}): PluginWithDevTools {
  let config: ResolvedConfig;
  let options: ResolvedA11yOptions;
  let server: ViteDevServer | undefined;
  let report: ReturnType<typeof createBuildReport> | undefined;
  const runtime = resolveRuntimeEntry();

  function sendToPage(event: string, tabId: TargetTab, payload?: unknown): void {
    const command: PageCommand = { tabId, payload };
    server?.ws.send(`${HMR_EVENT_PREFIX}:${event}`, command);
  }

  return {
    name: "vite-plugin-a11y",

    config(_, env) {
      const resolved = resolveOptions(userOptions, env.command);
      const extra: UserConfig = {};
      if (!resolved.enabled || env.command !== "serve") {
        return extra;
      }

      // In a published build axe-core is bundled into the runtime. When
      // running from source it is a CommonJS dependency Vite must pre-bundle.
      if (runtime.isSource) {
        extra.optimizeDeps = { include: ["vite-plugin-a11y > axe-core"] };
      }
      if (CLIENT_DEV_URL) {
        extra.server = {
          proxy: {
            [DEVTOOLS_UI_BASE]: { target: CLIENT_DEV_URL, changeOrigin: true, ws: true },
          },
        };
      }
      return extra;
    },

    configResolved(resolvedConfig) {
      config = resolvedConfig;
      options = resolveOptions(userOptions, config.command);
      if (config.command === "build" && options.report.enabled) {
        report = createBuildReport(options, config.root, config.logger);
      }
    },

    resolveId(id) {
      if (id === VIRTUAL_RUNTIME_ID) {
        return RESOLVED_VIRTUAL_RUNTIME_ID;
      }
    },

    load(id) {
      if (id !== RESOLVED_VIRTUAL_RUNTIME_ID) {
        return;
      }
      if (!options.enabled || config.command !== "serve") {
        return "export {}";
      }

      const runtimeConfig: A11yRuntimeConfig = {
        axe: options.axe,
        logIssues: options.logIssues,
        rootSelectors: options.rootSelectors,
      };
      return [
        `import { setupA11yRuntime } from ${JSON.stringify(toFsUrl(runtime.path))}`,
        `setupA11yRuntime(${JSON.stringify(runtimeConfig)}, import.meta.hot)`,
      ].join("\n");
    },

    transformIndexHtml() {
      if (!options.enabled || config.command !== "serve") {
        return;
      }
      return [
        {
          tag: "script",
          attrs: { type: "module", src: `${config.base}@id/__x00__${VIRTUAL_RUNTIME_ID}` },
          injectTo: "head",
        },
      ];
    },

    configureServer(viteServer) {
      server = viteServer;
      // The runtime is served from this package, which may live outside the project root.
      viteServer.config.server.fs.allow.push(dirname(runtime.path));
    },

    // --- Build-time report ---

    // `writeBundle` rather than `generateBundle`: Vite emits the HTML files in
    // its own `generateBundle`, after user plugins have run.
    async writeBundle(_, bundle) {
      if (!report || (this.environment && this.environment.name !== "client")) {
        return;
      }
      const current = report;
      const pages = Object.values(bundle).filter(
        (chunk) => chunk.type === "asset" && chunk.fileName.endsWith(".html"),
      );
      // Scans are serialized inside `scan`, axe-core is not reentrant.
      await Promise.all(
        pages.map((page) =>
          current.scan(page.fileName, page.type === "asset" ? String(page.source) : ""),
        ),
      );
    },

    async closeBundle() {
      if (!report) {
        return;
      }
      const current = report;
      report = undefined;
      if (await current.finish()) {
        process.exitCode = 1;
      }
    },

    // --- Vite DevTools integration ---

    devtools: {
      setup(ctx) {
        if (!options.enabled || ctx.mode !== "dev") {
          return;
        }

        const viteServer = ctx.viteServer ?? server;
        if (!viteServer) {
          return;
        }
        server = viteServer;

        const state = createA11yState(options);

        const clientDist = resolveClientDist();
        if (!CLIENT_DEV_URL) {
          if (!clientDist) {
            config.logger.warn("[vite-plugin-a11y] DevTools panel not found. Run the build first.");
            return;
          }
          ctx.views.hostStatic(DEVTOOLS_UI_BASE, clientDist);
        }

        const dockEntry: Parameters<typeof ctx.docks.register>[0] = {
          id: DOCK_ID,
          title: "Accessibility",
          icon: "ph:person-arms-spread-duotone",
          type: "iframe",
          url: DEVTOOLS_UI_BASE,
          category: "web",
        };
        const dock = ctx.docks.register(dockEntry);

        // The kit types RPC names through interfaces that plugins augment
        // globally. This plugin keeps its contract local (see rpc-types.ts)
        // and talks to the host through this narrow view instead.
        const rpc = ctx.rpc as unknown as LooseRpcHost;

        function updateBadge(): void {
          const count = state.activeViolationCount();
          dock.update({ badge: count > 0 ? String(count) : undefined });
        }

        function broadcast<T extends keyof A11yClientFunctions>(
          method: T,
          ...args: Parameters<A11yClientFunctions[T]>
        ): void {
          // The embedded dock client in the page is connected too but does not
          // implement these, hence `optional`.
          void rpc.broadcast({ method, args, optional: true, event: true }).catch(() => {});
        }

        // Page -> dev server -> DevTools panel
        const fromPage = (event: string, handler: (payload: never) => void): void => {
          viteServer.ws.on(`${HMR_EVENT_PREFIX}:${event}`, handler as (payload: unknown) => void);
        };

        fromPage(RUNTIME_EVENTS.SHOW_VIOLATIONS, (payload: ViolationsPayload) => {
          state.setViolations(payload);
          updateBadge();
          broadcast("vite-a11y:show-violations", payload);
        });
        fromPage(RUNTIME_EVENTS.SCAN_RUNNING, (payload: TabFlagPayload) => {
          state.setScanRunning(payload.tabId, payload.value);
          broadcast("vite-a11y:scan-running", payload);
        });
        fromPage(RUNTIME_EVENTS.CONSTANT_SCANNING_ENABLED, (payload: TabFlagPayload) => {
          state.setConstantScanningEnabled(payload.tabId, payload.value);
          broadcast("vite-a11y:constant-scanning-enabled", payload);
        });
        fromPage(RUNTIME_EVENTS.ROUTE_CHANGED, (payload: { tabId: string; route: string }) => {
          state.setRoute(payload.tabId, payload.route);
          broadcast("vite-a11y:route-changed", payload);
        });
        fromPage(RUNTIME_EVENTS.ACTIVE_TAB_CHANGED, (payload: ActiveTabPayload) => {
          state.setActiveTab(payload);
          updateBadge();
          broadcast("vite-a11y:active-tab-changed", payload);
        });

        // DevTools panel -> dev server -> page
        const command = <Args extends Array<unknown>>(
          name: string,
          event: string,
          toPayload?: (...args: Args) => unknown,
        ) =>
          defineRpcFunction({
            name: `${RPC_NAMESPACE}:${name}`,
            type: "action",
            setup: () => ({
              handler: async (tabId: TargetTab, ...args: Args) => {
                sendToPage(event, tabId, toPayload?.(...args));
              },
            }),
          });

        const rpcFunctions = [
          defineRpcFunction({
            name: `${RPC_NAMESPACE}:get-state`,
            type: "query",
            setup: () => ({
              handler: async () => state.snapshot(),
            }),
          }),
          command("connected", SERVER_EVENTS.CONNECTED),
          command("reset", SERVER_EVENTS.RESET),
          command("trigger-scan", SERVER_EVENTS.TRIGGER_SCAN),
          command("enable-constant-scanning", SERVER_EVENTS.ENABLE_CONSTANT_SCANNING),
          command("disable-constant-scanning", SERVER_EVENTS.DISABLE_CONSTANT_SCANNING),
          command("unhighlight-all", SERVER_EVENTS.UNHIGHLIGHT_ALL),
          command(
            "highlight-element",
            SERVER_EVENTS.HIGHLIGHT_ELEMENT,
            (selector: string, id?: number, color?: string): HighlightPayload => ({
              selector,
              id,
              color,
            }),
          ),
          command(
            "unhighlight-element",
            SERVER_EVENTS.UNHIGHLIGHT_ELEMENT,
            (selector: string) => selector,
          ),
          command(
            "update-element-id",
            SERVER_EVENTS.UPDATE_ELEMENT_ID,
            (selector: string, id: number): ElementIdPayload => ({ selector, id }),
          ),
          command(
            "remove-element-id-badge",
            SERVER_EVENTS.REMOVE_ELEMENT_ID_BADGE,
            (selector: string) => selector,
          ),
          command(
            "scroll-to-element",
            SERVER_EVENTS.SCROLL_TO_ELEMENT,
            (selector: string) => selector,
          ),
        ];

        for (const fn of rpcFunctions) {
          rpc.register(fn);
        }
      },
    },
  };
}
