<template>
  <section class="comments-section">
    <div class="container-narrow">
      <h2 class="section-title">{{ t('discussionTitle') }}</h2>
      <p class="section-subtitle">{{ t('discussionDesc') }}</p>

      <div v-if="!replyingTo" class="new-comment-form">
        <div class="form-row">
          <input
            v-model="newAuthor"
            class="author-input"
            :placeholder="t('authorName')"
            maxlength="64"
          />
        </div>
        <textarea
          v-model="newContent"
          class="content-input"
          :placeholder="t('commentPlaceholder')"
          rows="4"
          maxlength="5000"
        ></textarea>
        <div class="form-row form-footer">
          <span class="counter">{{ newContent.length }} / 5000</span>
          <button
            class="btn-primary"
            :disabled="!newContent.trim() || !newAuthor.trim() || submitting"
            @click="submitNew"
          >
            {{ submitting ? t('submitting') : t('submit') }}
          </button>
        </div>
        <div v-if="formError" class="form-error">{{ formError }}</div>
        <div v-if="loadError" class="form-error">
          {{ t('loadError') }}
        </div>
      </div>

      <div v-if="loading" class="loading">{{ t('loadingComments') }}</div>
      <div v-else-if="comments && comments.length > 0" class="comments-list">
        <CommentThread
          v-for="c in comments"
          :key="c.id"
          :comment="c"
          :chapter="chapter"
          :show-reply-form="replyingTo === c.id"
          @reply-toggle="replyingTo = (replyingTo === c.id ? null : c.id)"
          @reply-cancel="replyingTo = null"
          @added="loadComments"
        />
      </div>
      <div v-else class="empty">
        <p v-html="t('noComments')"></p>
      </div>
    </div>
  </section>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import { getComments, postComment } from '../lib/api.js';
import CommentThread from './CommentThread.vue';
import { t } from '../i18n/useI18n.js';

const props = defineProps({
  chapter: { type: String, required: true }
});

const comments = ref([]);
const loading = ref(true);
const loadError = ref(false);
const submitting = ref(false);
const formError = ref('');

const newAuthor = ref(localStorage.getItem('comment_author') || '');
const newContent = ref('');
const replyingTo = ref(false);

async function loadComments() {
  loading.value = true;
  loadError.value = false;
  const res = await getComments(props.chapter);
  if (res.error) {
    loadError.value = true;
    comments.value = [];
  } else {
    comments.value = res.comments || [];
  }
  loading.value = false;
}

async function submitNew() {
  if (!newContent.value.trim()) {
    formError.value = t('commentRequired');
    return;
  }
  if (!newAuthor.value.trim()) {
    formError.value = t('authorRequired');
    return;
  }
  submitting.value = true;
  formError.value = '';
  localStorage.setItem('comment_author', newAuthor.value.trim());
  try {
    const res = await postComment(
      props.chapter,
      newAuthor.value.trim(),
      newContent.value.trim()
    );
    if (res.success) {
      newContent.value = '';
      await loadComments();
    } else {
      formError.value = res.error || t('requestError');
    }
  } catch (e) {
    formError.value = e.message;
  } finally {
    submitting.value = false;
  }
}

onMounted(loadComments);
</script>

<style scoped>
.comments-section {
  padding: 32px 0 80px;
  border-top: 1px solid var(--border);
  margin-top: 32px;
}
.section-title {
  font-size: 24px;
  font-weight: 600;
  letter-spacing: -0.02em;
  margin: 32px 0 8px;
}
.section-subtitle {
  font-size: 14px;
  color: var(--text-muted);
  margin: 0 0 24px;
}
.new-comment-form {
  background: var(--bg-soft);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  padding: 16px;
  margin-bottom: 24px;
}
.form-row {
  margin-bottom: 8px;
}
.form-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 0;
  margin-top: 12px;
}
.author-input,
.content-input {
  width: 100%;
  padding: 10px 12px;
  background: var(--bg);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  font-size: 13px;
  font-family: var(--font-sans);
  color: var(--text);
  outline: none;
  box-sizing: border-box;
}
.author-input:focus,
.content-input:focus {
  border-color: var(--accent);
}
.content-input {
  resize: vertical;
  min-height: 60px;
}
.counter {
  font-size: 11px;
  color: var(--text-faint);
}
.btn-primary {
  padding: 8px 18px;
  font-size: 13px;
  border-radius: var(--radius);
  font-weight: 500;
  background: var(--text);
  color: var(--bg);
  border: 1px solid var(--text);
  transition: all 0.15s;
}
.btn-primary:hover:not(:disabled) {
  opacity: 0.85;
}
.btn-primary:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
.form-error {
  color: #d44;
  font-size: 12px;
  margin-top: 8px;
}
.comments-list {
  background: var(--bg);
}
.empty {
  padding: 32px 16px;
  text-align: center;
  background: var(--bg-muted);
  border-radius: var(--radius-lg);
  color: var(--text-muted);
}
.empty strong {
  color: var(--text);
}
.loading {
  padding: 24px;
  text-align: center;
  color: var(--text-muted);
}
</style>
