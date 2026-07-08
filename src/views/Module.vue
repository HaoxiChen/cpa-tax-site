<template>
  <div>
    <div v-if="!module" class="container" style="padding:80px 0;">{{ t('loading') }}</div>

    <template v-else>
      <div class="module-header">
        <div class="container-narrow">
          <div class="breadcrumb">
            <router-link to="/">{{ t('breadcrumbCourse') }}</router-link>
            <span>›</span>
            <router-link :to="courseLandingUrl(courseSlug)">{{ currentCourse?.name || courseSlug }}</router-link>
            <span>›</span>
            <span>{{ t('moduleLabel') }}{{ String(module.id).padStart(2, '0') }}</span>
          </div>
          <h1>{{ tModule(module.slug) }}</h1>
          <p class="meta">{{ module.chapters.length }}{{ t('chaptersCount') }} · {{ t('moduleLabel') }}{{ String(module.id).padStart(2, '0') }}</p>
        </div>
      </div>

      <div class="module-body">
        <div class="container-narrow">
          <p class="section-eyebrow">{{ t('chapterList') }}</p>
          <div class="chapter-list-table">
            <router-link
              v-for="ch in module.chapters"
              :key="ch.slug"
              :to="courseChapterUrl(courseSlug, module.slug, ch.slug.split('/').pop())"
            >
              <span class="num">{{ ch.number }}</span>
              <span class="title">{{ chTitle(ch) }}</span>
              <span class="arrow">→</span>
            </router-link>
          </div>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup>
import { useRoute } from 'vue-router';
import { ref, computed, onMounted, watch } from 'vue';
import { t, tModule } from '../i18n/useI18n.js';
import {
  loadCourses, getCourseSync, isLoaded,
  courseContentUrl, courseLandingUrl, courseChapterUrl
} from '../lib/courses.js';

const route = useRoute();
const data = ref(null);
const courseSlug = computed(() => route.params.courseSlug);
const moduleSlug = computed(() => route.params.moduleSlug);
const module = computed(() => data.value?.list.find(m => m.slug === moduleSlug.value));
const currentCourse = ref(null);

function chTitle(ch) {
  return (ch.title_en) ? ch.title_en : ch.title;
}

async function loadData() {
  if (!isLoaded()) await loadCourses().catch(() => {});
  currentCourse.value = getCourseSync(courseSlug.value);
  const res = await fetch(courseContentUrl(courseSlug.value));
  data.value = await res.json();
}

watch([courseSlug, moduleSlug], loadData);
onMounted(loadData);
</script>
