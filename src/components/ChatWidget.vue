<template>
  <div class="cf-ai-widget">
    <div class="cf-panel" role="dialog" :aria-label="t('chatTitle')">
      <!-- Header -->
      <header class="cf-header">
        <div class="cf-header-title">
          <strong>{{ t('chatTitle') }}</strong>
          <span class="cf-header-sub">{{ t('chatSubtitle') }}</span>
        </div>
        <div class="cf-header-actions">
          <select
            class="cf-model-chip"
            v-model="chat.model.value"
            :disabled="chat.currentModels.value.length <= 1 || chat.loading.value"
            :title="t('chatModelLabel')"
          >
            <option v-for="m in chat.currentModels.value" :key="m" :value="m">{{ m }}</option>
          </select>
          <button class="cf-icon-btn" @click="newConversation" :title="t('newChat')">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14M5 12h14"/></svg>
          </button>
          <button class="cf-icon-btn" @click="$emit('close')" :title="t('close')" aria-label="Close">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6L6 18M6 6l12 12"/></svg>
          </button>
        </div>
      </header>

      <!-- Messages -->
      <div class="cf-messages" ref="messagesEl">
        <!-- Empty state -->
        <div v-if="chat.messages.value.length === 0" class="cf-empty">
          <div class="cf-empty-title">{{ t('chatWelcome') }}</div>
          <div class="cf-suggestions">
            <button
              v-for="s in suggestions"
              :key="s.label"
              class="cf-suggestion"
              @click="chat.send(s.text)"
              :disabled="chat.loading.value"
            >
              {{ s.label }}
            </button>
          </div>
        </div>

        <!-- Message list -->
        <article
          v-for="(m, i) in chat.messages.value"
          :key="i"
          :class="['cf-msg', m.role]"
        >
          <div v-if="m.role === 'assistant'" class="cf-msg-avatar" aria-hidden="true">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M12 3l1.9 4.6L18.5 9.5 14 11.4 12 16l-2-4.6L5.5 9.5l4.6-1.9z"/>
              <path d="M5 17l.7 1.7L7.5 19.5l-1.7.7L5 22l-.7-1.7L2.5 19.5l1.7-.7z"/>
              <path d="M19 13l.5 1.2 1.2.5-1.2.5L19 16.5l-.5-1.2-1.2-.5 1.2-.5z"/>
            </svg>
          </div>
          <div class="cf-msg-body">
            <!-- Reasoning block -->
            <div v-if="m.thinking" class="cf-reasoning-block">
              <div class="cf-reasoning-preview" :class="{ expanded: reasoningExpanded[i] }">
                <span class="cf-reasoning-text">{{ md.truncate(m.thinking, 160) }}</span>
                <button class="cf-reasoning-toggle" @click.stop="reasoningExpanded[i] = !reasoningExpanded[i]">
                  {{ reasoningExpanded[i] ? t('reasoningCollapse') : t('reasoningExpand') }}
                </button>
              </div>
              <div v-if="reasoningExpanded[i]" class="cf-reasoning-full">
                <div class="cf-reasoning-content">{{ m.thinking }}</div>
              </div>
            </div>

            <!-- Content -->
            <div class="cf-msg-content" v-html="md.renderMarkdown(m.content)"></div>

            <!-- Assistant actions -->
            <div v-if="m.role === 'assistant'" class="cf-msg-actions">
              <button class="cf-link" @click="chat.copyText(m.content, i)" :title="t('copy')">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>
                <span>{{ chat.copyState.value[i] ? t('copied') : t('copy') }}</span>
              </button>
              <button class="cf-link" @click="chat.regenerate(i)" :title="t('regenerate')">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/></svg>
                <span>{{ t('regenerate') }}</span>
              </button>
              <details v-if="m.sources?.length" class="cf-sources">
                <summary>
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>
                  <span>{{ m.sources.length }} {{ t('sources') }}</span>
                </summary>
                <ol>
                  <li v-for="(s, j) in m.sources" :key="j" @click="openSource(s)">
                    <span class="cf-src-number">{{ s.number }}</span>
                    <span class="cf-src-title">{{ s.title }}</span>
                    <span class="cf-src-module">{{ chat.translateModuleName(s.module) }}</span>
                  </li>
                </ol>
              </details>
            </div>

            <div v-if="m.error" class="cf-msg-error">{{ m.error }}</div>
          </div>
        </article>

        <!-- Loading dots (non-streaming) -->
        <div v-if="chat.loading.value && !chat.streamingThinking.value" class="cf-msg assistant">
          <div class="cf-msg-avatar">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M12 3l1.9 4.6L18.5 9.5 14 11.4 12 16l-2-4.6L5.5 9.5l4.6-1.9z"/>
              <path d="M5 17l.7 1.7L7.5 19.5l-1.7.7L5 22l-.7-1.7L2.5 19.5l1.7-.7z"/>
              <path d="M19 13l.5 1.2 1.2.5-1.2.5L19 16.5l-.5-1.2-1.2-.5 1.2-.5z"/>
            </svg>
          </div>
          <div class="cf-msg-body">
            <div class="cf-msg-content cf-loading-dots"><span></span><span></span><span></span></div>
          </div>
        </div>

        <!-- Streaming thinking -->
        <div v-if="chat.streamingThinking.value" class="cf-reasoning-block cf-reasoning-streaming">
          <div class="cf-reasoning-preview">
            <div class="cf-grok-thinking"><span class="cf-grok-dot"></span><span class="cf-grok-dot"></span><span class="cf-grok-dot"></span></div>
            <span class="cf-reasoning-label">{{ t('thinkingLabel') }}</span>
          </div>
        </div>
      </div>

      <!-- Input -->
      <form class="cf-input" @submit.prevent="chat.send(input)">
        <textarea
          v-model="input"
          :placeholder="t('chatInputPlaceholder')"
          rows="1"
          @keydown.enter.exact.prevent="chat.send(input)"
          @input="autoresize"
          ref="inputEl"
          :disabled="chat.loading.value"
        ></textarea>
        <button
          type="submit"
          class="cf-send"
          :disabled="!input.trim() || chat.loading.value"
          :aria-label="chat.loading.value ? t('stop') : t('send')"
        >
          <svg v-if="!chat.loading.value" width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M3.4 20.4l17.5-7.5a1 1 0 0 0 0-1.8L3.4 3.6a1 1 0 0 0-1.4 1L4.6 11 12 12l-7.4 1L2 20.4a1 1 0 0 0 1.4 1z"/></svg>
          <svg v-else width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>
        </button>
      </form>

      <!-- Footer -->
      <footer class="cf-foot">
        <span v-if="chat.lastUsage.value">{{ chat.lastUsage.value }}</span>
        <span class="cf-foot-right">{{ t('chatFooter') }}</span>
      </footer>
    </div>
  </div>
</template>

<script setup>
import { ref, watch, onMounted, nextTick } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { t } from '../i18n/useI18n.js';
import { useChat } from '../composables/useChat.js';
import * as md from '../composables/useMarkdown.js';

const emit = defineEmits(['close']);

const router = useRouter();
const route = useRoute();

const input = ref('');
const inputEl = ref(null);
const messagesEl = ref(null);
const reasoningExpanded = ref({});

const chat = useChat();

// Scroll to bottom whenever messages or streaming thinking change
watch(
  [() => chat.messages.value.length, () => chat.streamingThinking.value],
  () => { nextTick(scrollToBottom); },
  { deep: true }
);

function newConversation() {
  chat.messages.value = [];
  chat.lastUsage.value = '';
  input.value = '';
  chat.copyState.value = {};
  nextTick(scrollToBottom);
}

function autoresize(e) {
  const el = e.target;
  el.style.height = 'auto';
  el.style.height = Math.min(el.scrollHeight, 120) + 'px';
}

function scrollToBottom() {
  if (messagesEl.value) messagesEl.value.scrollTop = messagesEl.value.scrollHeight;
}

function openSource(s) {
  if (s?.source) {
    const slug = route.params.courseSlug || 'taxation';
    router.push(`/${slug}/c/${s.source}`);
    setTimeout(() => emit('close'), 300);
  }
}

onMounted(() => {
  chat.loadProviders();
  chat.loadHistory();
});
</script>

<style scoped>
.cf-ai-widget {
  width: 100%; height: 100%;
  display: flex; flex-direction: column;
  font-family: var(--font-sans, -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif);
  color: var(--cf-fg, #111);
  background: #fff;
}
.cf-panel { width: 100%; height: 100%; display: flex; flex-direction: column; background: #fff; overflow: hidden; }

/* Header */
.cf-header {
  display: flex; align-items: center; justify-content: space-between;
  padding: 10px 14px; border-bottom: 1px solid #e5e7eb; background: #fff;
}
.cf-header-title { display: flex; flex-direction: column; gap: 1px; }
.cf-header-title strong { font-size: 13px; font-weight: 600; color: #111; letter-spacing: -0.005em; }
.cf-header-sub { font-size: 11px; color: #6b7280; }
.cf-header-actions { display: flex; align-items: center; gap: 4px; }
.cf-model-chip {
  font-size: 11px; font-weight: 500; padding: 4px 10px;
  border: 1px solid #e5e7eb; border-radius: 999px;
  background: #fff; color: #374151; cursor: pointer; max-width: 160px;
}
.cf-model-chip:hover { background: #f9fafb; border-color: #d1d5db; }
.cf-icon-btn {
  width: 28px; height: 28px; display: inline-flex; align-items: center; justify-content: center;
  background: transparent; border: 1px solid transparent; border-radius: 6px;
  color: #6b7280; cursor: pointer; transition: background .12s, color .12s;
}
.cf-icon-btn:hover { background: #f3f4f6; color: #111; }

/* Messages */
.cf-messages {
  flex: 1; overflow-y: auto; padding: 16px 14px;
  display: flex; flex-direction: column; gap: 18px; scroll-behavior: smooth; background: #fff;
}
.cf-messages::-webkit-scrollbar { width: 6px; }
.cf-messages::-webkit-scrollbar-thumb { background: #d1d5db; border-radius: 3px; }

/* Empty state */
.cf-empty { display: flex; flex-direction: column; gap: 14px; padding: 24px 8px; text-align: left; }
.cf-empty-title { font-size: 14px; color: #374151; line-height: 1.5; }
.cf-suggestions { display: flex; flex-direction: column; gap: 6px; }
.cf-suggestion {
  text-align: left; font-size: 13px; color: #111; padding: 10px 12px;
  background: #f9fafb; border: 1px solid #e5e7eb; border-radius: 8px;
  cursor: pointer; transition: background .12s, border-color .12s;
}
.cf-suggestion:hover:not(:disabled) { background: #f3f4f6; border-color: #d1d5db; }
.cf-suggestion:disabled { opacity: 0.5; cursor: not-allowed; }

/* Message layout */
.cf-msg { display: flex; gap: 10px; align-items: flex-start; }
.cf-msg.user { flex-direction: row-reverse; }
.cf-msg-avatar {
  flex: 0 0 24px; width: 24px; height: 24px; border-radius: 6px;
  background: #111; color: #fff; display: inline-flex; align-items: center; justify-content: center;
}
.cf-msg-body { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 4px; max-width: calc(100% - 34px); }
.cf-msg.user .cf-msg-body {
  background: #f3f4f6; border-radius: 12px 12px 2px 12px;
  padding: 8px 12px; font-size: 13.5px; color: #111;
}
.cf-msg-content { font-size: 13.5px; line-height: 1.6; color: #111; word-wrap: break-word; }
.cf-msg-content :deep(p) { margin: 0 0 8px; }
.cf-msg-content :deep(p:last-child) { margin-bottom: 0; }
.cf-msg-content :deep(ul), .cf-msg-content :deep(ol) { margin: 4px 0 8px; padding-left: 18px; }
.cf-msg-content :deep(li) { margin: 2px 0; }
.cf-msg-content :deep(code) { font-family: ui-monospace, SFMono-Regular, monospace; font-size: 12px; background: #f3f4f6; padding: 1px 5px; border-radius: 3px; }
.cf-msg-content :deep(pre) { background: #1f1f1f; color: #f3f4f6; padding: 10px 12px; border-radius: 6px; overflow-x: auto; font-size: 12px; margin: 6px 0; }
.cf-msg-content :deep(pre code) { background: transparent; padding: 0; color: inherit; }
.cf-msg-content :deep(table) { border-collapse: collapse; margin: 8px 0; font-size: 12.5px; }
.cf-msg-content :deep(th), .cf-msg-content :deep(td) { border: 1px solid #e5e7eb; padding: 6px 10px; text-align: left; }
.cf-msg-content :deep(th) { background: #f9fafb; font-weight: 600; }
.cf-msg-content :deep(a) { color: #2563eb; text-decoration: underline; text-underline-offset: 2px; }

/* Reasoning block */
.cf-reasoning-block { margin-bottom: 8px; border: 1px solid #e5e7eb; border-radius: 8px; overflow: hidden; }
.cf-reasoning-preview { display: flex; align-items: center; gap: 10px; padding: 8px 12px; background: #fafafa; font-size: 12.5px; color: #6b7280; }
.cf-reasoning-text { flex: 1; overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; white-space: pre-wrap; line-height: 1.5; }
.cf-reasoning-toggle { flex-shrink: 0; background: none; border: none; color: #6b7280; font-size: 11.5px; cursor: pointer; padding: 2px 6px; border-radius: 4px; white-space: nowrap; }
.cf-reasoning-toggle:hover { background: #f3f4f6; }
.cf-reasoning-full { padding: 10px 12px; border-top: 1px solid #f3f4f6; background: #fafafa; animation: cf-reasoning-enter .2s ease-out; }
@keyframes cf-reasoning-enter { from { opacity: 0; } to { opacity: 1; } }
.cf-reasoning-content { font-size: 11.5px; line-height: 1.6; color: #374151; white-space: pre-wrap; word-break: break-word; }
.cf-reasoning-streaming .cf-reasoning-preview { background: #f9fafb; padding: 6px 12px; }
.cf-grok-thinking { display: flex; align-items: center; gap: 3px; }
.cf-grok-dot { width: 4px; height: 4px; border-radius: 50%; background: #9ca3af; animation: cf-grok-bounce 1.2s ease-in-out infinite; }
.cf-grok-dot:nth-child(2) { animation-delay: 0.2s; }
.cf-grok-dot:nth-child(3) { animation-delay: 0.4s; }
@keyframes cf-grok-bounce { 0%, 60%, 100% { transform: translateY(0); opacity: 0.4; } 30% { transform: translateY(-4px); opacity: 1; } }
.cf-reasoning-label { font-size: 12px; color: #9ca3af; }

/* Actions */
.cf-msg-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; margin-top: 6px; }
.cf-link {
  display: inline-flex; align-items: center; gap: 4px; font-size: 11px; padding: 4px 8px;
  border-radius: 4px; color: #6b7280; background: transparent; border: 1px solid transparent;
  cursor: pointer; transition: background .12s, color .12s;
}
.cf-link:hover { background: #f3f4f6; color: #111; }
.cf-sources { font-size: 11px; color: #6b7280; }
.cf-sources summary {
  list-style: none; cursor: pointer; display: inline-flex; align-items: center; gap: 4px;
  padding: 4px 8px; border-radius: 4px; font-weight: 500; user-select: none;
}
.cf-sources summary::-webkit-details-marker { display: none; }
.cf-sources summary:hover { background: #f3f4f6; color: #111; }
.cf-sources ol { margin: 6px 0 0; padding: 0; list-style: none; display: flex; flex-direction: column; gap: 2px; }
.cf-sources li { display: flex; align-items: center; gap: 8px; padding: 6px 8px; border-radius: 6px; font-size: 11.5px; cursor: pointer; transition: background .12s; }
.cf-sources li:hover { background: #f3f4f6; }
.cf-src-number { flex: 0 0 auto; font-weight: 600; color: #111; font-variant-numeric: tabular-nums; font-family: ui-monospace, monospace; font-size: 11px; }
.cf-src-title { flex: 1; color: #374151; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.cf-src-module { flex: 0 0 auto; color: #9ca3af; font-size: 10.5px; }
.cf-msg-error { font-size: 12px; color: #b91c1c; background: #fef2f2; border: 1px solid #fecaca; padding: 6px 10px; border-radius: 6px; margin-top: 4px; }

/* Loading */
.cf-loading-dots { display: flex; gap: 4px; padding: 8px 0; }
.cf-loading-dots span { width: 6px; height: 6px; border-radius: 50%; background: #9ca3af; animation: cf-bounce 1.2s infinite; }
.cf-loading-dots span:nth-child(2) { animation-delay: .15s; }
.cf-loading-dots span:nth-child(3) { animation-delay: .3s; }
@keyframes cf-bounce { 0%, 60%, 100% { transform: translateY(0); opacity: 0.4; } 30% { transform: translateY(-4px); opacity: 1; } }

/* Input */
.cf-input { display: flex; align-items: flex-end; gap: 8px; padding: 10px 12px; border-top: 1px solid #e5e7eb; background: #fff; }
.cf-input textarea {
  flex: 1; resize: none; border: 1px solid #e5e7eb; border-radius: 10px; padding: 8px 12px;
  font-size: 13.5px; font-family: inherit; background: #f9fafb; color: #111; line-height: 1.5;
  max-height: 120px; overflow-y: auto; transition: border-color .15s, background .15s;
}
.cf-input textarea:focus { outline: none; border-color: #111; background: #fff; }
.cf-input textarea:disabled { opacity: 0.6; }
.cf-send {
  flex: 0 0 32px; width: 32px; height: 32px; border-radius: 8px; border: none;
  background: #111; color: #fff; cursor: pointer; display: inline-flex; align-items: center;
  justify-content: center; transition: background .15s, transform .1s;
}
.cf-send:hover:not(:disabled) { background: #1f1f1f; }
.cf-send:active:not(:disabled) { transform: scale(0.94); }
.cf-send:disabled { opacity: 0.35; cursor: not-allowed; }

/* Footer */
.cf-foot { display: flex; justify-content: space-between; align-items: center; gap: 8px; padding: 6px 14px; border-top: 1px solid #f3f4f6; background: #fafafa; font-size: 10.5px; color: #9ca3af; }
.cf-foot-right { font-style: italic; }

@media (max-width: 768px) { .cf-panel { width: 100%; height: 100%; } }
</style>
