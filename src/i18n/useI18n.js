// i18n composable — English only (per Kern 2026-07-07).
// The site used to support zh-CN / zh-TW / en via cpa_locale localStorage.
// All i18n switches have been removed; this file now just exports a
// translation function and module-name helper pinned to English.

import { ref } from 'vue';
import { UI, DEFAULT_LOCALE, MODULE_TRANSLATIONS } from './locales.js';

export const currentLocale = ref(DEFAULT_LOCALE);

// Set document lang on first import (browser only)
if (typeof document !== 'undefined') {
  document.documentElement.lang = 'en';
}

// Legacy compat: keep setLocale as a no-op (callers still import it)
export function setLocale() { /* no-op: English only */ }

// Translation function
export function t(key) {
  return (UI.en && UI.en[key]) || key;
}

// Translate module name by its slug (English)
export function tModule(moduleSlug) {
  const map = MODULE_TRANSLATIONS[moduleSlug];
  if (!map) return moduleSlug;
  return map.en || moduleSlug;
}

// "Module N · " prefix
export function tModulePrefix(id) {
  return `Module ${id} · `;
}

// Format relative time (English)
export function tRelativeTime(date) {
  const now = new Date();
  const then = new Date(date);
  const diffMs = now - then;
  const mins = Math.floor(diffMs / 60000);
  const u = UI.en;
  if (mins < 1) return u.justNow;
  if (mins < 60) return `${mins}${u.minutesAgo}`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}${u.hoursAgo}`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}${u.daysAgo}`;
  return then.toLocaleDateString('en-US');
}
