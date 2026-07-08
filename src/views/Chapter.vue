<template>
  <div class="layout-split">
    <aside class="sidebar">
      <router-link :to="courseLandingUrl(sb.courseSlug.value)" class="back-link">
        {{ t('backToCourse') }}
      </router-link>

      <!-- Modules + Chapters navigation -->
      <div class="sidebar-section" v-if="sb.data.value?.list">
        <div class="sidebar-label">{{ t('modulesLabel') }}</div>
        <ul class="module-nav">
          <li v-for="m in sb.data.value.list" :key="m.slug">
            <div
              class="module-link"
              :class="{ active: m.slug === sb.moduleSlug.value, expanded: sb.expandedModule.value === m.slug }"
              @click="sb.toggleModule(m.slug)"
            >
              <span class="mod-num">{{ String(m.id).padStart(2, '0') }}</span>
              <span class="mod-name">{{ tModule(m.slug) }}</span>
              <svg class="chevron" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                <path d="m9 18 6-6-6-6"/>
              </svg>
            </div>
            <ul v-if="sb.expandedModule.value === m.slug" class="chapter-nav">
              <li v-for="ch in m.chapters" :key="ch.slug">
                <router-link
                  :to="courseChapterUrl(sb.courseSlug.value, m.slug, ch.chapterSlug)"
                  class="chapter-link"
                  :class="{ active: sb.chapterSlug.value === ch.chapterSlug }"
                >
                  <span class="chapter-num">{{ ch.number }}</span>
                  <span class="chapter-name">{{ chTitle(ch) }}</span>
                </router-link>
              </li>
            </ul>
          </li>
        </ul>
      </div>

      <!-- Search -->
      <div class="sidebar-section search-section">
        <div class="search">
          <svg class="search-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>
          </svg>
          <input type="text" :placeholder="t('searchChapter')" v-model="sb.searchQuery.value" />
        </div>
        <div v-if="sb.searchResults.value.length > 0" class="search-results">
          <router-link
            v-for="r in sb.searchResults.value"
            :key="r.fullSlug"
            :to="courseChapterUrl(sb.courseSlug.value, r.moduleSlug, r.chapterSlug)"
            class="search-result"
            @click.native="sb.searchQuery.value = ''"
          >
            <span class="num">{{ r.number }}</span>
            <span class="title">{{ chTitle(r) }}</span>
            <div class="module">{{ tModule(r.moduleSlug) }}</div>
          </router-link>
        </div>
      </div>
    </aside>

    <!-- Main content -->
    <main>
      <div class="container-narrow">
        <div v-if="loading" style="padding:80px 0;color:var(--text-muted);">{{ t('loading') }}</div>
        <article v-else class="article" v-html="renderedHtml"></article>

        <div v-if="!loading && chapter" class="article-nav container-narrow">
          <router-link v-if="prevChapter" :to="courseChapterUrl(sb.courseSlug.value, sb.moduleSlug.value, prevChapter.chapterSlug)">
            <span class="arrow">{{ t('prevChapter') }}</span>
            <span class="label">{{ prevChapter.number }} {{ chTitle(prevChapter) }}</span>
          </router-link>
          <div v-else class="placeholder"></div>

          <router-link v-if="nextChapter" :to="courseChapterUrl(sb.courseSlug.value, sb.moduleSlug.value, nextChapter.chapterSlug)" style="text-align:right;">
            <span class="arrow">{{ t('nextChapter') }}</span>
            <span class="label">{{ nextChapter.number }} {{ chTitle(nextChapter) }}</span>
          </router-link>
          <div v-else class="placeholder"></div>
        </div>

        <CommentsSection v-if="chapter" :chapter="chapterFullSlug" />
      </div>
    </main>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted, nextTick } from 'vue';
import { useRoute } from 'vue-router';
import { marked } from 'marked';
import CommentsSection from '../components/CommentsSection.vue';
import { t, tModule } from '../i18n/useI18n.js';
import { courseChaptersBase, courseLandingUrl, courseChapterUrl } from '../lib/courses.js';
import { useChapterSidebar } from '../composables/useChapterSidebar.js';

const route = useRoute();
const sb = useChapterSidebar(route);

const chapter = ref(null);
const loading = ref(true);

function chTitle(ch) { return ch.title_en ? ch.title_en : ch.title; }

const chapterFullSlug = computed(() => `${sb.moduleSlug.value}/${sb.chapterSlug.value}`);

const prevChapter = computed(() => {
  if (!sb.module.value || !chapter.value) return null;
  const idx = sb.module.value.chapters.findIndex(c => c.slug === chapter.value.slug);
  return idx > 0 ? sb.module.value.chapters[idx - 1] : null;
});

const nextChapter = computed(() => {
  if (!sb.module.value || !chapter.value) return null;
  const idx = sb.module.value.chapters.findIndex(c => c.slug === chapter.value.slug);
  return idx >= 0 && idx < sb.module.value.chapters.length - 1 ? sb.module.value.chapters[idx + 1] : null;
});

const renderedHtml = computed(() => {
  if (!chapter.value?.content) return '';
  return marked.parse(chapter.value.content);
});

async function loadChapter() {
  loading.value = true;
  await sb.loadData();
  try {
    const res = await fetch(`${courseChaptersBase(sb.courseSlug.value)}/${chapterFullSlug.value}.json`);
    chapter.value = await res.json();
    loading.value = false;
    await nextTick();
    document.title = `${chapter.value.number} ${chapter.value.title} · CPA ${sb.courseSlug.value}`;
  } catch (e) {
    console.error(e);
    loading.value = false;
  }
}

watch([() => sb.courseSlug.value, () => sb.moduleSlug.value, () => sb.chapterSlug.value], loadChapter);
onMounted(loadChapter);
</script>
