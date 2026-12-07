# vite-plugin-a11y

[![npm version](https://img.shields.io/npm/v/vite-plugin-a11y?color=6d5dfc)](https://www.npmjs.com/package/vite-plugin-a11y)
[![npm downloads](https://img.shields.io/npm/dm/vite-plugin-a11y?color=6d5dfc)](https://www.npmjs.com/package/vite-plugin-a11y)
[![ci](https://github.com/timdamen/vite-plugin-a11y/actions/workflows/ci.yml/badge.svg)](https://github.com/timdamen/vite-plugin-a11y/actions/workflows/ci.yml)
[![license](https://img.shields.io/npm/l/vite-plugin-a11y?color=6d5dfc)](./LICENSE)

Real-time accessibility feedback for any Vite app, right inside [Vite DevTools](https://devtools.vite.dev).

`vite-plugin-a11y` scans your running app with [axe-core](https://github.com/dequelabs/axe-core) and adds an **Accessibility** panel to the Vite DevTools dock. You see WCAG violations as you build, highlight the affected elements on the page, and fix them without leaving your development environment.

It works with every framework Vite supports (Vue, React, Svelte, Solid, vanilla, …) and is the framework-agnostic sibling of [`@nuxt/a11y`](https://github.com/nuxt/a11y).

![The Accessibility panel in Vite DevTools, with the affected elements highlighted on the page](./.github/assets/devtools-highlight.png)

## Getting started

Vite DevTools requires Vite 8.3 or newer. The plugin works with every `@vitejs/devtools` version Vite recommends (0.7 and 0.8) as well as the newer 0.9; all three are tested in CI.

```bash
pnpm add -D vite-plugin-a11y @vitejs/devtools
```

```ts
// vite.config.ts
import { defineConfig } from "vite";
import a11y from "vite-plugin-a11y";

export default defineConfig({
  devtools: true,
  plugins: [a11y()],
});
```

`devtools: true` also enables Vite DevTools' build analyzer during `vite build`. Use `devtools: { apply: "serve" }` if you only want DevTools while developing.

Start your dev server, open the Vite DevTools dock in your app, and click the **Accessibility** icon. The first time you open DevTools it asks for the one-time code printed in your terminal.

No DevTools? The plugin still scans every page and logs violations to the browser console.

## Features

- 🔍 **A panel in Vite DevTools**: violations, affected elements and remediation guidance, next to your app.
- ⚡️ **Powered by axe-core**: the accessibility engine behind Lighthouse and most testing tools.
- 🎨 **Element highlighting**: pin a violation to outline its elements on the page, each with a numbered badge that matches the panel.
- 🎯 **Sorted by impact**: critical, serious, moderate and minor, with a WCAG level (A / AA / AAA) filter.
- 🔄 **Route aware**: results are tracked per route as you navigate, with the current page first. Works with any History API or hash router.
- ♻️ **Updates as you fix**: every hot update triggers a rescan, so a fixed violation disappears without a reload.
- ⚙️ **Auto-scan**: optionally rescan after clicks, input and keyboard events to catch issues in menus, dialogs and other transient UI.
- 🪟 **Multi-tab aware**: with the app open in several tabs, each tab's panel shows and controls only its own page.
- 🔢 **Dock badge**: the number of violations on the current page, visible without opening the panel.
- 📋 **Reports**: copy a plain-text report from the panel, or generate a markdown report during `vite build` for CI.

## The panel

![Violations grouped by impact across two routes](./.github/assets/devtools-routes.png)

**Summary.** Total violations and affected elements, counts per impact level (click one to jump to it), and how many pages have been scanned.

**Controls.** Run a scan, clear results, copy a report, toggle auto-scan, and filter by WCAG level.

**Violation cards.** Each card shows the impact, WCAG level, rule id, route, a description, and a link to the rule's documentation. Expand **Affected elements** to see every element's selector and what to fix.

**Highlighting.** _Highlight all elements_ pins every element of a violation; the pin button on a single element pins just that one. Pinned elements get an outline and a numbered badge on the page, and the crosshair button scrolls an element into view. Highlights are cleared when you navigate. Elements that wrap the whole page (`<html>`, `<body>`, your app's mount point) are listed but not highlighted.

## Configuration

```ts
a11y({
  // Enable in-browser scanning and the DevTools panel.
  // Default: true during `vite dev`, false otherwise.
  enabled: true,

  // Highlight every violation on the current page as soon as it is found.
  defaultHighlight: false,

  // Log violations to the browser console.
  logIssues: true,

  // Configure axe-core.
  axe: {
    options: {}, // passed to axe.configure()
    runOptions: {}, // passed to axe.run()
  },

  // Elements that wrap the whole app; violations on these are not highlighted.
  rootSelectors: ["#app", "#root", "#__nuxt", "#__next", "#svelte", "[data-v-app]"],

  // Build-time report (see below).
  report: {
    enabled: false,
    output: "a11y-report.md",
    failOnViolation: true,
  },
});
```

| Option                   | Type       | Default             | Description                                                                                                    |
| ------------------------ | ---------- | ------------------- | -------------------------------------------------------------------------------------------------------------- |
| `enabled`                | `boolean`  | `true` in dev       | Enable in-browser scanning and the DevTools panel.                                                             |
| `defaultHighlight`       | `boolean`  | `false`             | Pin and highlight all violations on the current page automatically.                                            |
| `logIssues`              | `boolean`  | `true`              | Log violations to the browser console.                                                                         |
| `axe.options`            | `object`   | `{}`                | [axe-core configuration](https://github.com/dequelabs/axe-core/blob/develop/doc/API.md#api-name-axeconfigure). |
| `axe.runOptions`         | `object`   | `{}`                | [axe-core run options](https://github.com/dequelabs/axe-core/blob/develop/doc/API.md#options-parameter).       |
| `rootSelectors`          | `string[]` | common mount points | Elements too broad to highlight.                                                                               |
| `report.enabled`         | `boolean`  | `false`             | Scan emitted HTML during `vite build`.                                                                         |
| `report.output`          | `string`   | `'a11y-report.md'`  | Report path, relative to the project root.                                                                     |
| `report.failOnViolation` | `boolean`  | `true`              | Exit with code 1 when the report contains violations.                                                          |

### Limiting the rules

```ts
a11y({
  axe: {
    // Only run WCAG 2.x A and AA rules
    runOptions: { runOnly: ["wcag2a", "wcag2aa"] },
    // Turn a single rule off
    options: { rules: [{ id: "color-contrast", enabled: false }] },
  },
});
```

### Build-time reports

With `report.enabled`, `vite build` scans every HTML file it emits and writes a markdown report grouped by impact:

```md
# Accessibility Report

Generated: 2026-12-07
Routes scanned: 5
Total violations: 23

## Critical (6)

### image-alt

**Images must have alternative text** | Routes: /, /about

Elements:

- `.hero-image` - Fix any of the following: ...
```

With `failOnViolation` (the default) the build exits with code 1 when violations are found, so CI fails.

The report scans static HTML without a browser. It is most useful for multi-page apps and statically generated sites. A single-page app only emits an empty shell, so use the DevTools panel for those. Rules that need layout or computed styles, such as color contrast, only run in the browser.

### Apps without an `index.html`

The plugin injects its runtime through Vite's `transformIndexHtml` hook. When your HTML is rendered by something else (a backend, SSR, middleware mode), import the runtime from your client entry instead:

```ts
if (import.meta.env.DEV) {
  import("virtual:vite-plugin-a11y/runtime");
}
```

## How it works

```mermaid
flowchart LR
  subgraph Page["Your app (browser)"]
    Runtime["a11y runtime<br/>axe-core · highlights · route tracking"]
  end
  subgraph Server["Vite dev server"]
    Plugin["vite-plugin-a11y"]
  end
  subgraph DevTools["Vite DevTools"]
    Panel["Accessibility panel"]
  end
  Runtime <-->|Vite HMR socket| Plugin
  Plugin <-->|DevTools RPC| Panel
```

1. The plugin injects a small runtime into your page during `vite dev`. It runs axe-core once the page has settled, after each navigation, and after each hot update.
2. Results travel to the dev server over Vite's existing HMR socket. The server keeps the latest results per browser tab.
3. The panel is an iframe dock entry served by Vite DevTools. It reads results over DevTools RPC and sends commands (scan, highlight, scroll to element) back the same way.

Nothing is added to production builds.

## Development

This repository is a [Vite+](https://viteplus.dev) monorepo. Install the `vp` CLI, then:

```bash
vp install        # install dependencies
vp run dev        # build the plugin and start the playground
vp check          # format, lint and type-check
vp run typecheck  # type-check Vue single-file components
vp run test       # run the unit tests
vp run test:e2e   # run the end-to-end tests (Playwright)
vp run build      # build everything
vp run ready      # check, type-check, unit tests and build, as CI runs them
```

| Path                        | What                                                                                                                |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `packages/vite-plugin-a11y` | The published plugin: Vite plugin (Node) and in-page runtime (browser).                                             |
| `packages/client`           | The DevTools panel, a Vue app built on [`@antfu/design`](https://github.com/antfu/design). Bundled into the plugin. |
| `apps/playground`           | A Vue app full of intentional accessibility issues, for trying things out.                                          |
| `e2e`                       | Playwright tests that drive the playground and the DevTools panel in a real browser.                                |

To work on the panel with hot reloading, run its dev server and point the playground at it:

```bash
vp run dev:client
```

```bash
VITE_A11Y_CLIENT_DEV_URL=http://localhost:3030 vp run playground#dev
```

### Testing

Unit tests (Vitest, through `vp test`) cover the runtime, the dev-server state, the build report and the plugin's Vite hooks.

End-to-end tests run the playground with the built plugin and operate the panel like a user would: scanning, highlighting, navigating, filtering by WCAG level, clearing, copying a report and auto-scan. Install the browser once, then run them:

```bash
vp run e2e#e2e:install
```

```bash
vp run test:e2e
```

```bash
vp run e2e#e2e:ui   # Playwright's interactive UI
```

Vite DevTools only talks to browsers it trusts. The tests keep that protection on: each run generates a secret that is handed to the playground dev server as a pre-approved DevTools token and to the test browser.

### Releasing

```bash
vp run release
```

This runs every check, asks for the new version, then commits, tags and pushes. The pushed tag triggers the release workflow, which publishes to npm (with provenance, using the `NPM_TOKEN` repository secret) and creates the GitHub release.

## Credits

This plugin is a port of [`@nuxt/a11y`](https://github.com/nuxt/a11y) to Vite DevTools. It is built with [Vite DevTools Kit](https://devtools.vite.dev/kit/), [axe-core](https://github.com/dequelabs/axe-core) and [`@antfu/design`](https://github.com/antfu/design).

## License

[MIT](./LICENSE)
