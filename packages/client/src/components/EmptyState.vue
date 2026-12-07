<script setup lang="ts">
import FeedbackEmptyState from "@antfu/design/components/Feedback/FeedbackEmptyState.vue";
import { useAxeVersion } from "../composables/axe-version.ts";

const { version: axeVersion, docsUrl: axeDocsUrl } = useAxeVersion();

const resources = [
  {
    href: "https://developer.mozilla.org/en-US/docs/Web/Accessibility",
    label: "MDN Web Accessibility Documentation",
  },
  {
    href: "https://aaardvarkaccessibility.com/wcag-plain-english/",
    label: "WCAG in Plain English",
  },
  {
    href: "https://www.w3.org/WAI/standards-guidelines/wcag/",
    label: 'Web Content Accessibility Guidelines "WCAG" (Normative)',
  },
];
</script>

<template>
  <div class="mx-auto max-w-md">
    <FeedbackEmptyState icon="i-ph:magnifying-glass-duotone">
      <h2 class="text-xl font-semibold">No issues found</h2>
    </FeedbackEmptyState>

    <div class="text-sm color-muted space-y-4 [&_a]:underline [&_a:hover]:color-base">
      <p>
        No issues found does not necessarily mean your application is fully accessible. The commonly
        accepted rate for automatically detectable accessibility issues is around 20-30%.
      </p>
      <p>
        The automated accessibility testing results of this tool are coming from
        <a href="https://www.deque.com/axe/" target="_blank" rel="noopener">axe-core</a>, which is a
        great starting point for identifying potential accessibility issues. All the rules the
        axe-core (v{{ axeVersion }}) engine checks for can be found in their
        <a :href="axeDocsUrl" target="_blank" rel="noopener">rules list {{ axeVersion }}</a>.
      </p>
      <p>
        For a more complete accessibility evaluation, consider testing manually against the
        <a href="https://www.w3.org/WAI/standards-guidelines/wcag/" target="_blank" rel="noopener"
          >WCAG guidelines</a
        >, with
        <a href="https://www.w3.org/WAI/people/" target="_blank" rel="noopener">real users</a>
        and
        <a
          href="https://www.w3.org/WAI/people-use-web/tools-techniques/"
          target="_blank"
          rel="noopener"
          >assistive technologies</a
        >
        to ensure accessibility for all.
      </p>

      <div class="pt-2">
        <h3 class="text-base color-base font-semibold mb-2">More resources to get you started:</h3>
        <ul class="pl-5 list-disc space-y-1">
          <li v-for="resource in resources" :key="resource.href">
            <a :href="resource.href" target="_blank" rel="noopener">{{ resource.label }}</a>
          </li>
        </ul>
      </div>
    </div>
  </div>
</template>
