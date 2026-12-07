<script setup lang="ts">
import type {
  A11yViolation,
  A11yViolationNode,
  ImpactColors,
} from "../../../vite-plugin-a11y/src/shared/types.ts";
import ActionIconButton from "@antfu/design/components/Action/ActionIconButton.vue";
import DisplayBadge from "@antfu/design/components/Display/DisplayBadge.vue";
import { computed } from "vue";
import { isDark } from "../composables/dark.ts";
import {
  getElementId,
  isElementPinned,
  pinElement,
  unpinElement,
} from "../composables/pinned-elements.ts";
import {
  currentRoute,
  highlightElement,
  removeElementIdBadge,
  scrollToElement,
  unhighlightElement,
} from "../composables/rpc.ts";
import { formatNodeSelector, getNodeSelector } from "../composables/selector.ts";
import { toast } from "../composables/toast.ts";

const props = defineProps<{
  violation: A11yViolation;
  impactColors: ImpactColors;
}>();

const currentColors = computed(() =>
  isDark.value ? props.impactColors.dark : props.impactColors.light,
);

// Elements can only be highlighted on the page that is currently open
const isOnCurrentRoute = computed(() => props.violation.route === currentRoute.value);

const wcagLevel = computed(() => {
  let maxLevel = "";
  for (const tag of props.violation.tags) {
    const match = tag.match(/^wcag\d+(a{1,3})$/);
    if (match?.[1] && match[1].length > maxLevel.length) {
      maxLevel = match[1];
    }
  }
  return maxLevel.toUpperCase() || null;
});

const highlightableNodes = computed(() => props.violation.nodes.filter((node) => !node.isRoot));

const isViolationPinned = computed(
  () =>
    highlightableNodes.value.length > 0 &&
    highlightableNodes.value.every((node) => isElementPinned(getNodeSelector(node))),
);

const hasAnyPinnedNodes = computed(() =>
  props.violation.nodes.some((node) => isElementPinned(getNodeSelector(node))),
);

function isNodeHighlighted(node: A11yViolationNode): boolean {
  return isElementPinned(getNodeSelector(node));
}

function showRootElementNotification(isDirectClick: boolean) {
  toast.warning(
    isDirectClick
      ? "This affected element cannot be highlighted because it is a root-level element (<html>, <body> tag)"
      : "One of the affected elements cannot be highlighted because it is a root-level element (<html>, <body> tag)",
    { icon: "i-ph:warning-duotone", duration: 5000 },
  );
}

function pin(node: A11yViolationNode) {
  const selector = getNodeSelector(node);
  const id = pinElement(selector);
  highlightElement(selector, id, currentColors.value.text);
}

function unpin(node: A11yViolationNode) {
  const selector = getNodeSelector(node);
  unpinElement(selector);
  removeElementIdBadge(selector);
  // Balances the highlight call from when the element was pinned
  unhighlightElement(selector);
}

function handleNodeClick(node: A11yViolationNode) {
  if (!isOnCurrentRoute.value) {
    return;
  }

  if (node.isRoot) {
    showRootElementNotification(true);
    return;
  }

  if (isNodeHighlighted(node)) {
    unpin(node);
  } else {
    pin(node);
  }
}

function handleScrollToElement(node: A11yViolationNode) {
  if (!isNodeHighlighted(node)) {
    pin(node);
  }
  scrollToElement(getNodeSelector(node));
}

function handleViolationClick() {
  if (!isOnCurrentRoute.value) {
    return;
  }

  if (isViolationPinned.value) {
    highlightableNodes.value.forEach(unpin);
    return;
  }

  highlightableNodes.value.forEach(pin);
  if (highlightableNodes.value.length < props.violation.nodes.length) {
    showRootElementNotification(false);
  }
}
</script>

<template>
  <article
    class="border rounded-xl bg-raised transition-colors"
    :class="[
      isViolationPinned ? 'border-primary-500 ring-2 ring-primary-500/40' : 'border-base',
      { 'op-fade': !isOnCurrentRoute },
    ]"
  >
    <div class="p-4">
      <div class="mb-2 flex flex-wrap gap-2 items-center">
        <DisplayBadge
          class="text-xs font-semibold uppercase"
          :color="currentColors.text"
          :text="violation.impact || 'unknown'"
        />
        <DisplayBadge v-if="wcagLevel" class="text-xs" :color="false" :text="`WCAG ${wcagLevel}`" />
        <code class="text-sm color-muted font-mono">{{ violation.id }}</code>

        <div
          v-if="hasAnyPinnedNodes"
          class="ml-auto p-1 flex flex-wrap gap-1 max-h-20 max-w-md items-center overflow-y-auto"
        >
          <button
            v-for="node in highlightableNodes"
            :key="getNodeSelector(node)"
            type="button"
            class="text-xs font-bold rounded-full flex shrink-0 h-6 w-6 transition items-center justify-center"
            :class="
              isNodeHighlighted(node)
                ? 'bg-primary-500 text-white hover:ring-2 hover:ring-primary-500/50'
                : 'bg-active color-muted hover:color-base'
            "
            :title="`Element ${getElementId(getNodeSelector(node)) || '#'} - Click to toggle`"
            :aria-label="`Toggle element ${getElementId(getNodeSelector(node)) || '#'}`"
            :aria-pressed="isNodeHighlighted(node)"
            @click="handleNodeClick(node)"
          >
            {{ getElementId(getNodeSelector(node)) || "#" }}
          </button>
        </div>
      </div>

      <div v-if="violation.route" class="text-xs color-muted mb-2 flex gap-1 items-center">
        <span class="i-ph:link" aria-hidden="true" />
        <span class="font-mono">{{ violation.route }}</span>
        <span v-if="!isOnCurrentRoute">· open this page to highlight its elements</span>
      </div>

      <h3 class="text-base font-semibold mb-1">{{ violation.help }}</h3>
      <p v-if="violation.description" class="text-sm color-muted mb-3">
        {{ violation.description }}
      </p>

      <div class="flex flex-wrap gap-x-4 gap-y-2 items-center">
        <button
          type="button"
          class="btn-action-sm"
          :disabled="!isOnCurrentRoute || highlightableNodes.length === 0"
          :aria-pressed="isViolationPinned"
          @click="handleViolationClick"
        >
          <span
            :class="isViolationPinned ? 'i-ph:push-pin-slash-duotone' : 'i-ph:push-pin-duotone'"
            aria-hidden="true"
          />
          {{ isViolationPinned ? "Remove highlights" : "Highlight all elements" }}
        </button>
        <a
          :href="violation.helpUrl"
          target="_blank"
          rel="noopener"
          class="text-sm color-active inline-flex gap-1 items-center hover:underline"
        >
          Learn about the
          <code class="text-xs font-mono px-1 py-0.5 rounded bg-code">{{ violation.id }}</code>
          rule
          <span class="i-ph:arrow-square-out" aria-hidden="true" />
        </a>
      </div>

      <details v-if="violation.nodes.length > 0" class="group mt-4">
        <summary
          class="text-sm font-medium flex gap-2 cursor-pointer select-none items-center hover:color-active"
        >
          <span
            class="i-ph:caret-right transition-transform group-open:rotate-90"
            aria-hidden="true"
          />
          Affected Elements ({{ violation.nodes.length }})
        </summary>

        <ul class="mt-2 pl-6 space-y-2">
          <li
            v-for="(node, index) in violation.nodes"
            :key="`${getNodeSelector(node)}-${index}`"
            class="p-3 border rounded-lg bg-secondary flex gap-2 transition items-start"
            :class="isNodeHighlighted(node) ? 'border-primary-500' : 'border-base'"
          >
            <span class="i-ph:code color-muted mt-0.5 shrink-0" aria-hidden="true" />
            <div class="flex-1 min-w-0">
              <code class="text-xs font-mono block break-all">{{ formatNodeSelector(node) }}</code>
              <p v-if="node.failureSummary" class="text-xs color-muted mt-2 whitespace-pre-line">
                {{ node.failureSummary }}
              </p>
              <p v-if="node.isRoot" class="text-xs color-muted mt-2">
                Root-level element: cannot be highlighted.
              </p>
            </div>
            <div v-if="isOnCurrentRoute && !node.isRoot" class="flex shrink-0 gap-1 items-center">
              <ActionIconButton
                compact
                icon="i-ph:crosshair-duotone"
                tooltip="Scroll to element"
                label="Scroll to element"
                @click="handleScrollToElement(node)"
              />
              <ActionIconButton
                compact
                :icon="isNodeHighlighted(node) ? 'i-ph:push-pin-fill' : 'i-ph:push-pin-duotone'"
                :active="isNodeHighlighted(node)"
                :tooltip="isNodeHighlighted(node) ? 'Remove highlight' : 'Highlight element'"
                :label="isNodeHighlighted(node) ? 'Remove highlight' : 'Highlight element'"
                @click="handleNodeClick(node)"
              />
              <span
                v-if="isNodeHighlighted(node)"
                class="text-xs text-white font-bold rounded-full bg-primary-500 flex h-6 w-6 items-center justify-center"
              >
                {{ getElementId(getNodeSelector(node)) }}
              </span>
            </div>
          </li>
        </ul>
      </details>
    </div>
  </article>
</template>

<style scoped>
summary {
  list-style: none;
}

summary::-webkit-details-marker {
  display: none;
}
</style>
