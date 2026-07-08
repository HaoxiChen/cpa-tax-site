/**
 * useChapterSidebar — sidebar state + helpers for Chapter.vue.
 * Manages module expansion state, search, and chapter navigation.
 */
import { ref, computed, watch } from 'vue';
import {
  loadCourses, isLoaded,
  courseContentUrl, courseChapterUrl
} from '../lib/courses.js';

export function useChapterSidebar(route) {
  const courseSlug = computed(() => route.params.courseSlug);
  const moduleSlug = computed(() => route.params.moduleSlug);
  const chapterSlug = computed(() => route.params.chapterSlug);

  const data = ref(null);
  const searchQuery = ref('');
  const expandedModule = ref(null);

  // Current module object
  const module = computed(() => data.value?.list.find(m => m.slug === moduleSlug.value));

  // All chapters matching search
  const searchResults = computed(() => {
    if (!searchQuery.value || searchQuery.value.length < 1 || !data.value) return [];
    const q = searchQuery.value.toLowerCase();
    const results = [];
    for (const m of data.value.list) {
      for (const ch of m.chapters) {
        if (
          ch.title.toLowerCase().includes(q) ||
          (ch.title_en && ch.title_en.toLowerCase().includes(q))
        ) {
          results.push({
            ...ch,
            moduleName: m.name,
            moduleSlug: m.slug,
            chapterSlug: ch.chapterSlug,
            fullSlug: `${m.slug}/${ch.chapterSlug}`
          });
        }
      }
    }
    return results.slice(0, 20);
  });

  function toggleModule(slug) {
    expandedModule.value = expandedModule.value === slug ? null : slug;
  }

  // Sync expanded module with current route
  watch(moduleSlug, (s) => { expandedModule.value = s; }, { immediate: true });

  // Load course content manifest
  async function loadData() {
    if (!isLoaded()) await loadCourses().catch(() => {});
    if (!data.value || data.value.__course !== courseSlug.value) {
      const res = await fetch(courseContentUrl(courseSlug.value));
      if (res.ok) {
        const d = await res.json();
        d.__course = courseSlug.value;
        data.value = d;
      }
    }
  }

  return {
    data, module, searchQuery, expandedModule,
    searchResults, courseSlug, moduleSlug, chapterSlug,
    toggleModule, loadData
  };
}
