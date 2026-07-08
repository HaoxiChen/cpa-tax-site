<template>
  <div class="container" style="padding: 60px 0; max-width: 720px;">
    <div v-if="loading" style="color: var(--text-muted);">{{ t('loading') }}</div>

    <div v-else-if="!course" style="text-align: center; padding: 80px 0;">
      <h2>Unknown course</h2>
      <p>The course "{{ courseSlug }}" does not exist.</p>
      <router-link to="/">← Back to home</router-link>
    </div>

    <div v-else-if="isComingSoon(course)">
      <p class="section-eyebrow">{{ course.shortName }}</p>
      <h1>{{ course.name }}</h1>
      <p style="color: var(--text-muted); font-size: 16px; line-height: 1.6; margin: 16px 0 32px;">
        {{ course.description }}
      </p>
      <div style="background: var(--bg-soft); border: 1px solid var(--border); border-radius: 12px; padding: 40px; text-align: center;">
        <div style="font-size: 32px; margin-bottom: 12px;">🚧</div>
        <h3 style="margin: 0 0 8px;">{{ t('comingSoon') }}</h3>
        <p style="color: var(--text-muted); margin: 0;">
          {{ t('courseLandingComingSoon') }}
        </p>
      </div>
      <p style="margin-top: 32px;">
        <router-link to="/">← {{ t('backHome') }}</router-link>
      </p>
    </div>

    <div v-else-if="isLive(course) && firstChapter" class="redirect-msg">
      <p style="color: var(--text-muted);">Loading {{ course.name }}…</p>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { t } from '../i18n/useI18n.js';
import {
  loadCourses, getCourseSync, isLoaded, isLive, isComingSoon,
  courseContentUrl, courseChapterUrl
} from '../lib/courses.js';

const route = useRoute();
const router = useRouter();
const loading = ref(true);
const data = ref(null);
const course = ref(null);

const courseSlug = computed(() => route.params.courseSlug);
const firstChapter = computed(() => {
  if (!data.value || !courseSlug.value) return null;
  const mod = data.value.list?.[0];
  const ch = mod?.chapters?.[0];
  if (!mod || !ch) return null;
  return { moduleSlug: mod.slug, chapterSlug: ch.chapterSlug, number: ch.number };
});

watch(
  [courseSlug],
  async () => {
    loading.value = true;
    if (!isLoaded()) await loadCourses().catch(() => {});
    course.value = getCourseSync(courseSlug.value);

    if (isLive(course.value)) {
      // Load course content to find first chapter for redirect
      const res = await fetch(courseContentUrl(courseSlug.value));
      if (res.ok) data.value = await res.json();
      // Redirect to first chapter
      if (firstChapter.value) {
        router.replace(
          courseChapterUrl(courseSlug.value, firstChapter.value.moduleSlug, firstChapter.value.chapterSlug)
        );
        return;
      }
    }
    loading.value = false;
  },
  { immediate: true }
);
</script>

<style scoped>
.redirect-msg {
  text-align: center;
  padding: 80px 0;
  color: var(--text-muted);
}
</style>
