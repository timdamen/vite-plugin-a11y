<script setup lang="ts">
import type {
  A11yViolation,
  ImpactStat,
  ViolationsByImpact,
  WcagLevel,
} from "../../vite-plugin-a11y/src/shared/types.ts";
import FeedbackTip from "@antfu/design/components/Feedback/FeedbackTip.vue";
import FeedbackToasts from "@antfu/design/components/Feedback/FeedbackToasts.vue";
import FormCheckbox from "@antfu/design/components/Form/FormCheckbox.vue";
import { provideColorScheme } from "@antfu/design/composables/colorScheme";
import { computed, onMounted, ref } from "vue";
import { IMPACT_COLORS, IMPACT_LEVELS } from "../../vite-plugin-a11y/src/shared/constants.ts";
import ControlPanel from "./components/ControlPanel.vue";
import EmptyState from "./components/EmptyState.vue";
import LoadingSkeleton from "./components/LoadingSkeleton.vue";
import ScrollToTop from "./components/ScrollToTop.vue";
import ViolationsList from "./components/ViolationsList.vue";
import ViolationStatsCard from "./components/ViolationStatsCard.vue";
import { initAutoHighlight } from "./composables/auto-highlight.ts";
import { useAxeVersion } from "./composables/axe-version.ts";
import { isDark } from "./composables/dark.ts";
import { clearAllPinned } from "./composables/pinned-elements.ts";
import {
  axeViolations,
  connect,
  connectionError,
  currentRoute,
  onRouteChange,
  unhighlightAll,
} from "./composables/rpc.ts";
import { useSkeletonLoader } from "./composables/skeleton-loader.ts";
import { toast } from "./composables/toast.ts";

provideColorScheme(() => (isDark.value ? "dark" : "light"));

const showCurrentPageFirst = ref(true);
const wcagFilter = ref<WcagLevel>("all");

const wcagLevelOptions: Array<{ value: WcagLevel; label: string }> = [
  { value: "all", label: "No filter" },
  { value: "A", label: "Level A" },
  { value: "AA", label: "Level AA" },
  { value: "AAA", label: "Level AAA" },
];

function matchesWcagLevel(tags: Array<string>, level: WcagLevel): boolean {
  if (level === "all") {
    return true;
  }
  return tags.some((tag) => {
    const match = tag.match(/^wcag\d+(a{1,3})$/);
    return !!match?.[1] && match[1].length <= level.length;
  });
}

const { version: axeVersion, docsUrl: axeDocsUrl } = useAxeVersion();
const { isShowingSkeleton } = useSkeletonLoader();

onRouteChange(() => {
  // Pins belong to the page that was just left
  clearAllPinned();
  unhighlightAll();
});

onMounted(async () => {
  await connect();
  initAutoHighlight();
});

const violations = computed(() =>
  axeViolations.value.filter((v) => matchesWcagLevel(v.tags, wcagFilter.value)),
);

const violationsByImpact = computed<ViolationsByImpact>(() => {
  const grouped: ViolationsByImpact = { critical: [], serious: [], moderate: [], minor: [] };
  violations.value.forEach((v: A11yViolation) => {
    grouped[v.impact || "moderate"].push(v);
  });
  return grouped;
});

const totalViolations = computed(() => violations.value.length);
const totalElements = computed(() => violations.value.reduce((sum, v) => sum + v.nodes.length, 0));
const totalPages = computed(
  () => new Set(violations.value.map((v) => v.route).filter(Boolean)).size,
);

const impactStats = computed<Array<ImpactStat>>(() =>
  IMPACT_LEVELS.map((impact) => ({
    impact,
    count: violationsByImpact.value[impact].length,
    elementsCount: violationsByImpact.value[impact].reduce((sum, v) => sum + v.nodes.length, 0),
    colors: IMPACT_COLORS[impact],
  })),
);

function plural(count: number, word: string): string {
  return `${word}${count === 1 ? "" : "s"}`;
}
</script>

<template>
  <main class="mx-auto p-4 max-w-5xl min-h-screen">
    <header class="mb-4">
      <div class="mb-1 flex gap-2.5 items-center">
        <span class="i-ph:person-arms-spread-duotone text-2xl color-active" aria-hidden="true" />
        <h1 class="text-xl font-semibold">Accessibility Violations</h1>
      </div>
      <p class="text-sm color-muted">
        Automated accessibility testing results powered by
        <a :href="axeDocsUrl" target="_blank" rel="noopener" class="underline hover:color-base">
          axe-core {{ axeVersion }}
        </a>
      </p>
    </header>

    <FeedbackTip v-if="connectionError" type="error" icon="i-ph:plugs-duotone" class="mb-4">
      Could not connect to the Vite dev server: {{ connectionError }}
    </FeedbackTip>

    <ControlPanel
      v-model:wcag-filter="wcagFilter"
      :total-violations="totalViolations"
      :wcag-level-options="wcagLevelOptions"
      :has-violations="axeViolations.length > 0"
    />

    <section v-if="totalViolations > 0" class="mb-6" aria-label="Summary">
      <p class="text-sm color-muted mb-3">
        <strong class="color-base font-semibold">{{ totalViolations }}</strong>
        {{ plural(totalViolations, "violation") }} affecting
        <strong class="color-base font-semibold">{{ totalElements }}</strong>
        {{ plural(totalElements, "element") }}
        <template v-if="totalPages > 0">
          on <strong class="color-base font-semibold">{{ totalPages }}</strong>
          {{ plural(totalPages, "page") }}
        </template>
      </p>

      <FormCheckbox
        v-if="totalPages > 1"
        v-model="showCurrentPageFirst"
        label="Show issues on current page first"
        class="mb-3"
      />

      <ViolationStatsCard :stats="impactStats" />
    </section>

    <LoadingSkeleton v-if="isShowingSkeleton" />

    <EmptyState v-else-if="totalViolations === 0" />

    <ViolationsList
      v-else
      :violations-by-impact="violationsByImpact"
      :show-current-page-first="showCurrentPageFirst"
      :current-route="currentRoute"
    />

    <ScrollToTop />
    <FeedbackToasts :items="toast.toasts.value" position="top-right" @dismiss="toast.dismiss" />
  </main>
</template>
