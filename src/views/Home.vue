<template>
  <div>
    <section class="hero">
      <div class="container">
        <div class="hero-eyebrow">
          <span style="width:6px;height:6px;background:#5e6ad2;border-radius:50%;display:inline-block;"></span>
          CPA Australia
        </div>
        <h1 v-html="courseTitle"></h1>
        <p>{{ t('courseSubtitle') }}</p>
      </div>
    </section>

    <section class="modules-section">
      <div class="container">
        <p class="section-eyebrow">{{ t('allModules') }}</p>
        <h2 class="section-title">{{ t('coursesMenu') }}</h2>
        <p class="section-subtitle">{{ t('allModulesDesc') }}</p>

        <div class="modules-grid">
          <router-link
            v-for="c in courses"
            :key="c.slug"
            :to="courseLandingUrl(c.slug)"
            class="module-card"
            :class="{ 'is-coming-soon': isComingSoon(c) }"
          >
            <span class="num">{{ String(c.order).padStart(2, '0') }}</span>
            <h3>{{ c.name }}</h3>
            <p class="course-desc">{{ c.description }}</p>
            <div class="meta">
              <span v-if="isLive(c)" class="status-badge status-live">{{ c.status }}</span>
              <span v-else class="status-badge status-coming">{{ t('comingSoon') }}</span>
              <span class="arrow">→</span>
            </div>
          </router-link>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';
import { t } from '../i18n/useI18n.js';
import { loadCourses, courseLandingUrl, isLive, isComingSoon } from '../lib/courses.js';

const courses = ref([]);

const courseTitle = computed(() => {
  const text = t('courseTitle');
  const parts = text.split(/<accent>|<\/accent>/);
  return parts.map((p, i) =>
    i % 2 === 1 ? `<span class="accent">${p}</span>` : p
  ).join('');
});

onMounted(async () => {
  try {
    const data = await loadCourses();
    courses.value = (data.courses || []).slice().sort((a, b) => a.order - b.order);
  } catch (e) {
    console.error('Failed to load courses:', e);
  }
});
</script>

<style scoped>
.course-desc {
  color: var(--text-muted);
  font-size: 13px;
  line-height: 1.5;
  margin: 8px 0 12px;
  flex: 1;
}
.module-card {
  display: flex;
  flex-direction: column;
  text-decoration: none;
  color: inherit;
}
.module-card.is-coming-soon {
  opacity: 0.7;
}
.status-badge {
  display: inline-block;
  font-size: 10px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  padding: 3px 8px;
  border-radius: 4px;
}
.status-live {
  background: rgba(94, 106, 210, 0.12);
  color: var(--accent);
}
.status-coming {
  background: var(--bg-muted);
  color: var(--text-muted);
}
</style>
