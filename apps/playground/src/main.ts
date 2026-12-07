import { createApp } from "vue";
import { createRouter, createWebHistory } from "vue-router";
import App from "./App.vue";

// Every page in this playground contains intentional accessibility issues.
// See A11Y-ISSUES.md for the full list.
const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: "/", component: () => import("./pages/index.vue") },
    { path: "/about-us", component: () => import("./pages/about-us.vue") },
    { path: "/contact", component: () => import("./pages/contact.vue") },
    { path: "/interactive", component: () => import("./pages/interactive.vue") },
  ],
  scrollBehavior: () => ({ top: 0 }),
});

createApp(App).use(router).mount("#app");
