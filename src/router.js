import { createRouter, createWebHistory } from 'vue-router';
import Home from './views/Home.vue';
import CourseLanding from './views/CourseLanding.vue';
import ModuleView from './views/Module.vue';
import Chapter from './views/Chapter.vue';

const routes = [
  { path: '/', name: 'home', component: Home },
  { path: '/:courseSlug', name: 'course', component: CourseLanding },
  { path: '/:courseSlug/m/:moduleSlug', name: 'module', component: ModuleView },
  { path: '/:courseSlug/c/:moduleSlug/:chapterSlug', name: 'chapter', component: Chapter },
  { path: '/:catchAll(.*)', redirect: '/' }
];

export default createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior(to, from, savedPosition) {
    if (savedPosition) return savedPosition;
    return { top: 0 };
  }
});
