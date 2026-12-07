<script setup lang="ts">
import FeedbackSkeleton from "@antfu/design/components/Feedback/FeedbackSkeleton.vue";
</script>

<template>
  <div class="space-y-3" role="status" aria-label="Scanning for accessibility violations">
    <div v-for="i in 3" :key="i" class="p-4 border border-base rounded-xl bg-raised">
      <div class="mb-3 flex gap-2 items-center">
        <FeedbackSkeleton variant="rect" :width="72" :height="20" />
        <FeedbackSkeleton variant="rect" :width="64" :height="20" />
        <FeedbackSkeleton variant="rect" :width="120" :height="14" />
      </div>
      <FeedbackSkeleton variant="rect" width="55%" :height="18" class="mb-3" />
      <FeedbackSkeleton :lines="2" />
    </div>
  </div>
</template>
