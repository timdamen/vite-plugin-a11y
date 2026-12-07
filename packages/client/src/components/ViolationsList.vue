<script setup lang="ts">
import type {
  A11yViolation,
  ViolationsByImpact,
} from "../../../vite-plugin-a11y/src/shared/types.ts";
import type axe from "axe-core";
import DisplayBadge from "@antfu/design/components/Display/DisplayBadge.vue";
import { computed } from "vue";
import { IMPACT_COLORS, IMPACT_LEVELS } from "../../../vite-plugin-a11y/src/shared/constants.ts";
import ViolationCard from "./ViolationCard.vue";

const props = defineProps<{
  violationsByImpact: ViolationsByImpact;
  showCurrentPageFirst: boolean;
  currentRoute: string;
}>();

interface Group {
  key: string;
  title: string;
  impact: NonNullable<axe.ImpactValue>;
  /** Only the first group of an impact level is the target of the stats links. */
  anchor: boolean;
  violations: Array<A11yViolation>;
  elementCount: number;
}

function toGroups(
  pick: (violation: A11yViolation) => boolean,
  suffix: string,
  anchor: boolean,
): Array<Group> {
  return IMPACT_LEVELS.map((impact) => {
    const violations = props.violationsByImpact[impact]
      .filter(pick)
      .toSorted((a, b) => a.id.localeCompare(b.id));
    return {
      key: `${impact}${suffix}`,
      title: `${impact} Issues${suffix}`,
      impact,
      anchor,
      violations,
      elementCount: violations.reduce((sum, v) => sum + v.nodes.length, 0),
    };
  }).filter((group) => group.violations.length > 0);
}

const displayGroups = computed<Array<Group>>(() => {
  if (!props.showCurrentPageFirst) {
    return toGroups(() => true, "", true);
  }

  const current = toGroups((v) => v.route === props.currentRoute, "", true);
  const seen = new Set(current.map((group) => group.impact));
  const others = toGroups((v) => v.route !== props.currentRoute, " (Other Pages)", false).map(
    (group) => ({ ...group, anchor: !seen.has(group.impact) }),
  );
  return [...current, ...others];
});
</script>

<template>
  <div class="space-y-6">
    <section v-for="group in displayGroups" :key="group.key">
      <h2
        :id="group.anchor ? `${group.impact}-issues` : undefined"
        class="text-sm color-muted tracking-wide font-semibold mb-3 flex gap-2 uppercase items-center scroll-mt-4"
      >
        {{ group.title }}
        <DisplayBadge :color="false" :text="String(group.violations.length)" />
        <span class="text-xs font-normal normal-case">
          ({{ group.elementCount }} element{{ group.elementCount !== 1 ? "s" : "" }})
        </span>
      </h2>

      <div class="space-y-3">
        <ViolationCard
          v-for="v in group.violations"
          :key="`${v.route}:${v.id}:${v.impact}`"
          :violation="v"
          :impact-colors="IMPACT_COLORS[v.impact ?? 'minor']"
        />
      </div>
    </section>
  </div>
</template>
