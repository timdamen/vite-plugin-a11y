<script setup lang="ts">
import type { ImpactStat } from "../../../vite-plugin-a11y/src/shared/types.ts";
import DisplayBadge from "@antfu/design/components/Display/DisplayBadge.vue";
import { isDark } from "../composables/dark.ts";

defineProps<{
  stats: Array<ImpactStat>;
}>();
</script>

<template>
  <div class="gap-3 grid grid-cols-2 sm:grid-cols-4">
    <component
      :is="stat.count > 0 ? 'a' : 'div'"
      v-for="stat in stats"
      :key="stat.impact"
      :href="stat.count > 0 ? `#${stat.impact}-issues` : undefined"
      class="p-3 border border-base rounded-xl bg-raised block transition-colors"
      :class="stat.count > 0 ? 'hover:border-active' : 'op-fade'"
    >
      <DisplayBadge
        class="text-xs capitalize mb-2"
        :color="isDark ? stat.colors.dark.text : stat.colors.light.text"
        :text="stat.impact"
      />
      <div class="text-2xl font-bold">{{ stat.count }}</div>
      <div class="text-xs color-muted mt-1">
        {{ stat.elementsCount }} element{{ stat.elementsCount !== 1 ? "s" : "" }}
      </div>
    </component>
  </div>
</template>
