<script setup lang="ts">
import { useWindowScroll } from "@vueuse/core";
import { computed } from "vue";

const { y } = useWindowScroll();
const visible = computed(() => y.value > 300);

function scrollToTop() {
  window.scrollTo({ top: 0, behavior: "smooth" });
}
</script>

<template>
  <Transition
    enter-active-class="transition duration-200"
    leave-active-class="transition duration-200"
    enter-from-class="op0 translate-y-2"
    leave-to-class="op0 translate-y-2"
  >
    <button
      v-if="visible"
      type="button"
      class="text-white p-3 rounded-full bg-primary-500 flex shadow-lg bottom-6 right-6 fixed z-nav hover:bg-primary-600"
      aria-label="Scroll to top"
      @click="scrollToTop"
    >
      <span class="i-ph:caret-up-bold" aria-hidden="true" />
    </button>
  </Transition>
</template>
