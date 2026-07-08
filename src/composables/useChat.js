/**
 * useChat — chat state + API call composable.
 * All the state and logic for ChatWidget, extracted so the component
 * stays focused on template rendering.
 */
import { ref, computed, watch } from 'vue';
import { useRoute } from 'vue-router';
import { MODULE_TRANSLATIONS } from '../i18n/locales.js';
import { t } from '../i18n/useI18n.js';
import { stripMarkdown } from './useMarkdown.js';

const STORAGE_KEY = 'cpa_ai_history';

export function useChat() {
  const route = useRoute();

  // ----- State -----
  const messages = ref([]);
  const loading = ref(false);
  const streamingThinking = ref('');
  const lastUsage = ref('');
  const copyState = ref({});
  const model = ref('');
  const availableProviders = ref([]);
  const error = ref(null);

  // ----- Load history from localStorage -----
  function loadHistory() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const data = JSON.parse(raw);
      if (Array.isArray(data?.messages)) {
        messages.value = data.messages;
        lastUsage.value = data.lastUsage || '';
      }
    } catch {}
  }
  function saveHistory() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        messages: messages.value,
        lastUsage: lastUsage.value
      }));
    } catch {}
  }
  watch([messages, lastUsage], saveHistory, { deep: true });

  // ----- Load available models from /api/chat -----
  async function loadProviders() {
    try {
      const res = await fetch('/api/chat');
      if (!res.ok) return;
      const data = await res.json();
      availableProviders.value = data.providers || [];
      if (availableProviders.value.length && !model.value) {
        model.value = availableProviders.value[0].defaultModel;
      }
    } catch (e) {
      console.error('Failed to load providers:', e);
    }
  }
  watch(
    () => availableProviders.value[0]?.models,
    (models) => {
      if (models?.length && !models.includes(model.value)) {
        model.value = availableProviders.value[0]?.defaultModel || models[0];
      }
    }
  );

  // ----- SSE stream handler -----
  let _headingInterval = null;
  const thinkingHeadings = [
    'Planning response...', 'Analyzing question...', 'Retrieving knowledge...',
    'Structuring answer...', 'Reviewing regulations...', 'Checking compliance...'
  ];
  const currentHeading = ref('');
  const headingAnimating = ref(false);

  function startHeadingCycle() {
    currentHeading.value = thinkingHeadings[0];
    headingAnimating.value = true;
    let idx = 0;
    _headingInterval = setInterval(() => {
      headingAnimating.value = false;
      setTimeout(() => {
        idx = (idx + 1) % thinkingHeadings.length;
        currentHeading.value = thinkingHeadings[idx];
        headingAnimating.value = true;
      }, 80);
    }, 2800);
  }
  function stopHeadingCycle() {
    if (_headingInterval) { clearInterval(_headingInterval); _headingInterval = null; }
    headingAnimating.value = false;
  }

  async function handleSSEStream(res) {
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let done = false;

    while (!done) {
      const { value, done: d } = await reader.read();
      done = d;
      if (!value) continue;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';
      for (const line of lines) {
        if (!line.startsWith('data: ')) continue;
        const jsonStr = line.slice(6).trim();
        if (jsonStr === '[DONE]') continue;
        try {
          const event = JSON.parse(jsonStr);
          if (event.ok !== undefined) {
            stopHeadingCycle();
            streamingThinking.value = '';
            messages.value.push({
              role: 'assistant',
              content: event.content || '',
              thinking: event.thinking || '',
              sources: event.sources || [],
              model: event.model,
              provider: event.provider
            });
            const u = event.usage || {};
            lastUsage.value = u.total_tokens
              ? `${event.provider}/${event.model} · ${u.total_tokens} tokens · ${(event.elapsed_ms / 1000).toFixed(1)}s`
              : `${event.provider}/${event.model} · ${(event.elapsed_ms / 1000).toFixed(1)}s`;
            return;
          }
          if (event.thinking !== undefined) {
            streamingThinking.value = event.thinking;
          }
        } catch {}
      }
    }
    stopHeadingCycle();
    streamingThinking.value = '';
  }

  // ----- Core API call -----
  async function callProvider(history, message) {
    error.value = null;
    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message,
          history,
          model: model.value || null,
          course: route.params.courseSlug || 'taxation'
        })
      });

      if (res.headers.get('content-type')?.includes('text/event-stream')) {
        await handleSSEStream(res);
        return;
      }

      const data = await res.json();
      stopHeadingCycle();
      streamingThinking.value = '';

      if (data.ok) {
        messages.value.push({
          role: 'assistant',
          content: data.content || '',
          thinking: data.thinking || '',
          sources: data.sources || [],
          model: data.model,
          provider: data.provider
        });
        const u = data.usage || {};
        lastUsage.value = u.total_tokens
          ? `${data.provider}/${data.model} · ${u.total_tokens} tokens · ${(data.elapsed_ms / 1000).toFixed(1)}s`
          : `${data.provider}/${data.model} · ${(data.elapsed_ms / 1000).toFixed(1)}s`;
      } else {
        messages.value.push({
          role: 'assistant',
          content: '',
          error: data.hint ? t('chatErrorNoKey') : (data.error || t('chatError'))
        });
      }
    } catch (e) {
      stopHeadingCycle();
      streamingThinking.value = '';
      messages.value.push({
        role: 'assistant',
        content: '',
        error: e.message || t('chatError')
      });
    } finally {
      loading.value = false;
    }
  }

  // ----- Send a message -----
  async function send(text) {
    const msg = (text || '').trim();
    if (!msg || loading.value || !model.value) return;
    messages.value.push({ role: 'user', content: msg });
    copyState.value = {};
    loading.value = true;
    streamingThinking.value = '';
    startHeadingCycle();

    const history = messages.value
      .slice(0, -1)
      .filter(m => !m.error && (m.role === 'user' || m.role === 'assistant'))
      .slice(-10)
      .map(m => ({ role: m.role, content: stripMarkdown(m.content) }));

    await callProvider(history, msg);
  }

  // ----- Regenerate a past assistant message -----
  async function regenerate(msgIdx) {
    if (loading.value) return;
    for (let i = msgIdx - 1; i >= 0; i--) {
      if (messages.value[i].role === 'user') {
        const userMsg = messages.value[i].content;
        messages.value = messages.value.slice(0, i + 1);
        loading.value = true;
        streamingThinking.value = '';
        startHeadingCycle();
        const history = messages.value
          .slice(0, -1)
          .filter(m => !m.error && (m.role === 'user' || m.role === 'assistant'))
          .slice(-10)
          .map(m => ({ role: m.role, content: stripMarkdown(m.content) }));
        await callProvider(history, userMsg);
        return;
      }
    }
  }

  // ----- Copy -----
  async function copyText(text, idx) {
    try {
      await navigator.clipboard.writeText(text || '');
      copyState.value = { ...copyState.value, [idx]: true };
      setTimeout(() => { copyState.value = { ...copyState.value, [idx]: false }; }, 1500);
    } catch {}
  }

  // ----- Module name translation -----
  function translateModuleName(moduleName) {
    return MODULE_TRANSLATIONS[moduleName]?.en || moduleName;
  }

  const currentModels = computed(() => availableProviders.value[0]?.models || []);

  return {
    messages, loading, streamingThinking, lastUsage,
    copyState, model, availableProviders, currentModels,
    currentHeading, headingAnimating, error,
    loadHistory, loadProviders, send, regenerate,
    copyText, translateModuleName,
    stopHeadingCycle
  };
}
