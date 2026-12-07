<script setup lang="ts">
import type { WcagLevel } from "../../../vite-plugin-a11y/src/shared/types.ts";
import ActionButton from "@antfu/design/components/Action/ActionButton.vue";
import FormSelect from "@antfu/design/components/Form/FormSelect.vue";
import FormSwitch from "@antfu/design/components/Form/FormSwitch.vue";
import LayoutCard from "@antfu/design/components/Layout/LayoutCard.vue";
import { computed } from "vue";
import { formatViolationsReport } from "../../../vite-plugin-a11y/src/shared/format-report.ts";
import { copyToClipboard } from "../composables/clipboard.ts";
import { clearAllPinned } from "../composables/pinned-elements.ts";
import {
  axeViolations,
  currentRoute,
  disableConstantScanning,
  enableConstantScanning,
  isConstantScanningEnabled,
  isScanRunning,
  resetViolations,
  triggerScan,
} from "../composables/rpc.ts";
import { toast } from "../composables/toast.ts";

const props = defineProps<{
  totalViolations: number;
  wcagLevelOptions: Array<{ value: WcagLevel; label: string }>;
  hasViolations: boolean;
}>();

const wcagFilter = defineModel<WcagLevel>("wcagFilter", { required: true });

const wcagFilterModel = computed<string>({
  get: () => wcagFilter.value,
  set: (value) => {
    wcagFilter.value = value as WcagLevel;
  },
});

const autoScan = computed<boolean>({
  get: () => isConstantScanningEnabled.value,
  set: (enabled) => (enabled ? enableConstantScanning() : disableConstantScanning()),
});

function handleReset() {
  clearAllPinned();
  resetViolations();
}

async function handleCopyReport() {
  const report = formatViolationsReport(axeViolations.value, currentRoute.value);
  if (await copyToClipboard(report)) {
    toast.success("Report copied to clipboard", {
      icon: "i-ph:check-circle-duotone",
      duration: 3000,
    });
  } else {
    toast.error("Failed to copy report to clipboard", {
      icon: "i-ph:x-circle-duotone",
      duration: 5000,
    });
  }
}
</script>

<template>
  <LayoutCard class="mb-4">
    <div class="flex flex-wrap gap-x-4 gap-y-3 items-center">
      <div class="flex flex-wrap gap-2 items-center">
        <ActionButton
          variant="primary"
          size="sm"
          icon="i-ph:play-duotone"
          :loading="isScanRunning"
          @click="triggerScan"
        >
          {{ isScanRunning ? "Scanning" : "Run Scan" }}
        </ActionButton>
        <ActionButton
          size="sm"
          icon="i-ph:trash-duotone"
          :disabled="props.totalViolations === 0"
          @click="handleReset"
        >
          Clear Results
        </ActionButton>
        <ActionButton
          size="sm"
          icon="i-ph:copy-duotone"
          :disabled="props.totalViolations === 0"
          @click="handleCopyReport"
        >
          Copy Report
        </ActionButton>
      </div>

      <FormSwitch v-model="autoScan" label="Auto-scan on user events" />

      <label v-if="props.hasViolations" class="text-sm flex gap-2 items-center">
        <span class="color-muted">WCAG level</span>
        <FormSelect
          v-model="wcagFilterModel"
          :options="props.wcagLevelOptions"
          aria-label="WCAG level filter"
          class="h-8! min-w-32!"
        />
      </label>
    </div>

    <p v-if="isConstantScanningEnabled" class="text-xs color-muted mt-3">
      Scanning automatically on mouse, keyboard, and touch events
    </p>
  </LayoutCard>
</template>
