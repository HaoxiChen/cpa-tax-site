// Course registry / helpers — client-side.
//
// Source of truth for course list is /public/courses.json (fetched at runtime).
// This module exposes helpers to resolve URLs, detect status, and find the
// current course from a Vue Router route.

import { ref } from 'vue';

const COURSES_JSON_URL = '/courses.json';

let _coursesPromise = null;
const _courses = ref([]);
const _loaded = ref(false);
const _error = ref(null);

/**
 * Fetch /courses.json (once, memoized). Returns Promise<{ version, default, courses }>.
 */
export function loadCourses() {
  if (_coursesPromise) return _coursesPromise;
  _coursesPromise = fetch(COURSES_JSON_URL)
    .then(r => {
      if (!r.ok) throw new Error(`Failed to load ${COURSES_JSON_URL}: HTTP ${r.status}`);
      return r.json();
    })
    .then(data => {
      _courses.value = data.courses || [];
      _loaded.value = true;
      return data;
    })
    .catch(err => {
      _error.value = err;
      throw err;
    });
  return _coursesPromise;
}

/**
 * Synchronous accessor (only works after loadCourses() resolves).
 */
export function getCoursesSync() {
  return _courses.value;
}

export function getCourseSync(slug) {
  return _courses.value.find(c => c.slug === slug) || null;
}

export const isLoaded = () => _loaded.value;
export const loadError = () => _error.value;

/**
 * Default course slug (from courses.json).
 * Used when route doesn't carry a courseSlug.
 */
export async function getDefaultCourse() {
  const data = await loadCourses();
  return data.default;
}

/**
 * URL helpers.
 */
export function courseContentUrl(slug) {
  return `/content-${slug}.json`;
}

export function courseChaptersBase(slug) {
  return `/chapters-${slug}`;
}

export function courseLandingUrl(slug) {
  return `/${slug}`;
}

export function courseModuleUrl(slug, moduleSlug) {
  return `/${slug}/m/${moduleSlug}`;
}

export function courseChapterUrl(slug, moduleSlug, chapterSlug) {
  return `/${slug}/c/${moduleSlug}/${chapterSlug}`;
}

/**
 * Course status.
 */
export function isLive(course) { return course?.status === 'live'; }
export function isComingSoon(course) { return course?.status === 'coming-soon'; }

/**
 * Route helpers.
 *
 * Routes have the shape:
 *   /                                  -> Home (no course)
 *   /:courseSlug                       -> CourseLanding
 *   /:courseSlug/m/:moduleSlug         -> Module
 *   /:courseSlug/c/:moduleSlug/:slug   -> Chapter
 */
export function getCourseSlugFromRoute(route) {
  return route.params.courseSlug || null;
}

/**
 * Composable-style: returns a reactive ref to the current course object
 * based on the route. Must be called inside <script setup>.
 */
export function useCurrentCourse(route) {
  const slug = ref(route.params.courseSlug || null);
  const course = ref(slug.value ? getCourseSync(slug.value) : null);

  // Watch route changes; re-evaluate course from slug.
  if (route) {
    import('vue').then(({ watch }) => {
      watch(
        () => route.params.courseSlug,
        async (newSlug) => {
          slug.value = newSlug || null;
          if (!newSlug) {
            course.value = null;
            return;
          }
          if (!isLoaded()) await loadCourses().catch(() => {});
          course.value = getCourseSync(newSlug);
        }
      );
    });
  }
  return { courseSlug: slug, course };
}
