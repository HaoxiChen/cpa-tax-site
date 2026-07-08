<template>
  <div class="course-switcher">
    <button class="course-btn" @click="open = !open" :title="t('coursesMenu')">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/>
        <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>
      </svg>
      <span>{{ currentLabel }}</span>
      <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <polyline points="6 9 12 15 18 9"/>
      </svg>
    </button>

    <div v-if="open" class="course-menu" @click.self="open = false">
      <div class="course-menu-inner">
        <button
          v-for="c in courses"
          :key="c.slug"
          class="course-option"
          :class="{ active: currentSlug === c.slug, 'is-coming-soon': isComingSoon(c) }"
          @click="select(c)"
        >
          <span class="check">{{ currentSlug === c.slug ? '✓' : '' }}</span>
          <span class="course-name">{{ c.name }}</span>
          <span class="course-status" :class="`status-${c.status}`">
            {{ isLive(c) ? 'live' : t('comingSoon') }}
          </span>
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { t } from '../i18n/useI18n.js';
import { loadCourses, isLive, isComingSoon, courseLandingUrl } from '../lib/courses.js';

const route = useRoute();
const router = useRouter();
const open = ref(false);
const courses = ref([]);

const currentSlug = computed(() => route.params.courseSlug || null);

const currentLabel = computed(() => {
  if (!currentSlug.value) return t('coursesMenu');
  const c = courses.value.find(x => x.slug === currentSlug.value);
  return c ? c.shortName : t('coursesMenu');
});

function select(c) {
  open.value = false;
  // If clicking the current course, do nothing
  if (c.slug === currentSlug.value) return;
  router.push(courseLandingUrl(c.slug));
}

onMounted(async () => {
  try {
    const data = await loadCourses();
    courses.value = (data.courses || []).slice().sort((a, b) => a.order - b.order);
  } catch (e) {
    console.error('CourseSwitcher: failed to load courses', e);
  }
});
</script>

<style scoped>
.course-switcher {
  position: relative;
}
.course-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 10px;
  font-size: 13px;
  color: var(--text-muted);
  border-radius: 5px;
  transition: all 0.15s;
  font-family: inherit;
  background: transparent;
  border: 1px solid transparent;
  cursor: pointer;
}
.course-btn:hover {
  background: var(--bg-muted);
  color: var(--text);
}
.course-btn svg:first-child {
  opacity: 0.6;
}
.course-menu {
  position: fixed;
  inset: 0;
  z-index: 100;
}
.course-menu-inner {
  position: absolute;
  top: 50px;
  right: 24px;
  min-width: 220px;
  background: var(--bg);
  border: 1px solid var(--border-strong);
  border-radius: var(--radius);
  box-shadow: 0 4px 24px rgba(0,0,0,0.08);
  overflow: hidden;
}
.course-option {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 10px 14px;
  font-size: 13px;
  color: var(--text);
  text-align: left;
  transition: background 0.1s;
  background: transparent;
  border: none;
  cursor: pointer;
  font-family: inherit;
}
.course-option:hover {
  background: var(--bg-muted);
}
.course-option.active {
  background: var(--accent-soft);
  color: var(--accent);
}
.course-option.is-coming-soon {
  opacity: 0.7;
}
.check {
  display: inline-block;
  width: 14px;
  font-size: 12px;
  color: var(--accent);
}
.course-name {
  flex: 1;
}
.course-status {
  display: inline-block;
  font-size: 10px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  padding: 2px 6px;
  border-radius: 3px;
}
.status-live {
  background: rgba(94, 106, 210, 0.12);
  color: var(--accent);
}
.status-coming-soon {
  background: var(--bg-muted);
  color: var(--text-muted);
}
@media (max-width: 768px) {
  .course-menu-inner { right: 12px; }
}
</style>
