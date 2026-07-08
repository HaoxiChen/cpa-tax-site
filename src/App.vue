<template>
  <div class="app" :class="{ 'sidebar-open': aiDrawerOpen }">
    <header class="header">
      <div class="container header-inner">
        <router-link to="/" class="logo">
          <span class="logo-mark">CPA</span>
          <span>{{ t('title') }}</span>
        </router-link>
        <nav class="nav">
          <router-link to="/">{{ t('courseNav') }}</router-link>
          <a href="#" @click.prevent="goRandom">{{ t('randomChapter') }}</a>
          <button class="nav-ai-btn" @click="toggleAi">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M12 3l1.9 4.6L18.5 9.5 14 11.4 12 16l-2-4.6L5.5 9.5l4.6-1.9z"/>
              <path d="M5 17l.7 1.7L7.5 19.5l-1.7.7L5 22l-.7-1.7L2.5 19.5l1.7-.7z"/>
              <path d="M19 13l.5 1.2 1.2.5-1.2.5L19 16.5l-.5-1.2-1.2-.5 1.2-.5z"/>
            </svg>
            {{ aiDrawerOpen ? t('close') : 'AI' }}
          </button>
          <CourseSwitcher />
        </nav>
      </div>
    </header>

    <main class="main-content">
      <router-view />
    </main>

    <!-- AI Sidebar (fixed position, pinned to right edge of viewport) -->
    <aside class="ai-sidebar" :class="{ open: aiDrawerOpen }" :aria-hidden="!aiDrawerOpen">
      <ChatWidget v-if="aiDrawerOpen" @close="aiDrawerOpen = false" />
    </aside>

    <footer class="footer">
      <div class="container footer-inner">
        <span>{{ t('copyright') }}</span>
        <span style="font-variant-numeric: tabular-nums;">{{ t('fyData') }}</span>
      </div>
    </footer>
  </div>
</template>

<script setup>
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import { t } from './i18n/useI18n.js';
import CourseSwitcher from './components/CourseSwitcher.vue';
import ChatWidget from './components/ChatWidget.vue';

const router = useRouter();
const aiDrawerOpen = ref(false);

function toggleAi() {
  aiDrawerOpen.value = !aiDrawerOpen.value;
}

async function goRandom() {
  try {
    // Pick the first live course (typically 'taxation') and a random chapter
    const { loadCourses, getDefaultCourse, courseContentUrl, courseChapterUrl } = await import('./lib/courses.js');
    const data = await loadCourses();
    const slug = data.default || 'taxation';
    const res = await fetch(courseContentUrl(slug));
    const content = await res.json();
    const allChapters = content.list.flatMap(m => m.chapters.map(c => ({ ...c, module: m.slug })));
    const ch = allChapters[Math.floor(Math.random() * allChapters.length)];
    router.push(courseChapterUrl(slug, ch.module, ch.slug.split('/').pop()));
  } catch (e) {
    console.error(e);
  }
}
</script>

<style scoped>
.app {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
}

/* ---------- AI Sidebar: position: fixed, pinned to viewport ---------- */
.main-content {
  min-width: 0;
  overflow-x: hidden;
  /* Reserve space on the right when AI sidebar is open so main content
     doesn't get covered by the fixed-positioned sidebar. */
  transition: padding-right .25s cubic-bezier(0.4, 0, 0.2, 1);
}
.app.sidebar-open .main-content {
  padding-right: var(--ai-sidebar-width, 420px);
}

.ai-sidebar {
  position: fixed;
  top: var(--header-height, 56px);     /* sit below the page header */
  right: 0;
  bottom: 0;
  width: var(--ai-sidebar-width, 420px);
  z-index: 40;                          /* same as left sidebar; header is 50 */
  background: #fff;
  border-left: 1px solid var(--border, #e0e0e0);
  overflow: hidden;
  transform: translateX(100%);          /* closed: hidden off-screen to the right */
  transition: transform .25s cubic-bezier(0.4, 0, 0.2, 1);
}
.app.sidebar-open .ai-sidebar {
  transform: translateX(0);             /* open: pinned to right edge of viewport */
}

.nav-ai-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 5px 12px;
  background: #111;
  color: #fff;
  border: 1px solid #111;
  border-radius: 6px;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  transition: background .15s, border-color .15s;
  font-family: inherit;
}
.nav-ai-btn:hover {
  background: #1f1f1f;
  border-color: #1f1f1f;
}

/* ---------- Mobile: AI sidebar full-screen overlay (unchanged) ---------- */
@media (max-width: 768px) {
  .ai-sidebar {
    top: 0;             /* cover the header on mobile */
    width: 100vw;
    border-left: none;
  }
  .app.sidebar-open .main-content {
    padding-right: 0;
    opacity: 0;
    pointer-events: none;
  }
}
</style>
