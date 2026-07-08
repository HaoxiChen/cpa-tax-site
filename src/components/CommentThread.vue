<template>
  <div class="comment-thread">
    <div class="comment-header">
      <div class="author">
        <span class="avatar" :style="{ background: avatarColor }">{{ initials }}</span>
        <span class="name">{{ comment.author }}</span>
        <span class="time">{{ relativeTime }}</span>
      </div>
      <button v-if="!isReply && !showReplyForm" class="reply-btn" @click="$emit('reply-toggle')">
        {{ t('reply') }}
      </button>
    </div>

    <div class="comment-content" v-html="formattedContent"></div>

    <div class="comment-actions">
      <button class="upvote-btn" :class="{ voted: voted }" @click="onUpvote">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="m18 15-6-6-6 6"></path>
        </svg>
        <span>{{ comment.upvotes || 0 }}</span>
      </button>
    </div>

    <div v-if="showReplyForm" class="reply-form">
      <input v-model="replyAuthor" class="reply-author" :placeholder="t('authorName')" maxlength="64" />
      <textarea
        v-model="replyContent"
        class="reply-content"
        :placeholder="t('commentPlaceholder')"
        rows="3"
        maxlength="5000"
      ></textarea>
      <div class="reply-actions">
        <button class="btn-secondary" @click="$emit('reply-cancel')">{{ t('cancel') }}</button>
        <button class="btn-primary" :disabled="!replyContent.trim() || !replyAuthor.trim() || submitting" @click="submitReply">
          {{ submitting ? t('submitting') : t('submitReply') }}
        </button>
      </div>
      <div v-if="replyError" class="form-error">{{ replyError }}</div>
    </div>

    <div v-if="comment.replies && comment.replies.length > 0" class="replies">
      <CommentThread
        v-for="reply in comment.replies"
        :key="reply.id"
        :comment="reply"
        :chapter="chapter"
        is-reply
        @added="$emit('refresh')"
      />
    </div>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue';
import { postComment, upvote } from '../lib/api.js';
import { t, tRelativeTime } from '../i18n/useI18n.js';

const props = defineProps({
  comment: { type: Object, required: true },
  chapter: { type: String, required: true },
  isReply: { type: Boolean, default: false },
  showReplyForm: { type: Boolean, default: false }
});

const emit = defineEmits(['reply-toggle', 'reply-cancel', 'refresh', 'added']);

const replyAuthor = ref(localStorage.getItem('comment_author') || '');
const replyContent = ref('');
const submitting = ref(false);
const replyError = ref('');
const voted = ref(false);

const initials = computed(() => {
  const a = props.comment.author || '?';
  return a.slice(0, 2).toUpperCase();
});

const avatarColor = computed(() => {
  const hash = (props.comment.author || '')
    .split('')
    .reduce((s, c) => s + c.charCodeAt(0), 0);
  const hue = hash % 360;
  return `hsl(${hue}, 50%, 70%)`;
});

const relativeTime = computed(() => tRelativeTime(props.comment.created_at));

const formattedContent = computed(() => {
  let content = props.comment.content || '';
  content = content
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  content = content.replace(/\n/g, '<br>');
  return content;
});

async function onUpvote() {
  if (voted.value) return;
  voted.value = true;
  const res = await upvote(props.comment.id);
  if (res.success) {
    props.comment.upvotes = res.upvotes;
  } else {
    voted.value = false;
  }
}

async function submitReply() {
  if (!replyContent.value.trim()) {
    replyError.value = t('commentRequired');
    return;
  }
  if (!replyAuthor.value.trim()) {
    replyError.value = t('authorRequired');
    return;
  }
  submitting.value = true;
  replyError.value = '';
  localStorage.setItem('comment_author', replyAuthor.value.trim());
  try {
    const res = await postComment(
      props.chapter,
      replyAuthor.value.trim(),
      replyContent.value.trim(),
      props.comment.id
    );
    if (res.success) {
      replyContent.value = '';
      emit('added');
    } else {
      replyError.value = res.error || t('requestError');
    }
  } catch (e) {
    replyError.value = e.message;
  } finally {
    submitting.value = false;
  }
}
</script>

<style scoped>
.comment-thread {
  padding: 16px 0;
  border-bottom: 1px solid var(--border);
}
.replies {
  margin-left: 32px;
  margin-top: 12px;
  border-left: 2px solid var(--border);
  padding-left: 16px;
}
.replies .comment-thread {
  border-bottom: 1px solid var(--border);
}
.replies .comment-thread:last-child {
  border-bottom: none;
}
.comment-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}
.author {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
}
.avatar {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 10px;
  font-weight: 600;
  color: white;
  flex-shrink: 0;
}
.name {
  font-weight: 500;
  color: var(--text);
}
.time {
  color: var(--text-faint);
  font-size: 12px;
}
.reply-btn {
  font-size: 12px;
  color: var(--text-muted);
  padding: 4px 8px;
  border-radius: 4px;
  transition: all 0.15s;
}
.reply-btn:hover {
  background: var(--bg-muted);
  color: var(--text);
}
.comment-content {
  font-size: 14px;
  line-height: 1.6;
  color: var(--text);
  margin-bottom: 8px;
  word-break: break-word;
}
.comment-actions {
  display: flex;
  align-items: center;
  gap: 12px;
}
.upvote-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  padding: 3px 8px;
  border-radius: 100px;
  border: 1px solid var(--border);
  color: var(--text-muted);
  transition: all 0.15s;
}
.upvote-btn:hover {
  border-color: var(--border-strong);
  color: var(--text);
}
.upvote-btn.voted {
  border-color: var(--accent);
  color: var(--accent);
  background: var(--accent-soft);
}
.reply-form {
  margin-top: 12px;
  padding: 12px;
  background: var(--bg-muted);
  border-radius: var(--radius);
}
.reply-author {
  width: 100%;
  padding: 8px 12px;
  background: var(--bg);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  font-size: 13px;
  color: var(--text);
  margin-bottom: 8px;
  outline: none;
}
.reply-author:focus {
  border-color: var(--accent);
}
.reply-content {
  width: 100%;
  padding: 8px 12px;
  background: var(--bg);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  font-size: 13px;
  color: var(--text);
  font-family: var(--font-sans);
  resize: vertical;
  outline: none;
}
.reply-content:focus {
  border-color: var(--accent);
}
.reply-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 8px;
}
.btn-primary, .btn-secondary {
  padding: 6px 14px;
  font-size: 13px;
  border-radius: var(--radius);
  font-weight: 500;
  transition: all 0.15s;
}
.btn-primary {
  background: var(--text);
  color: var(--bg);
  border: 1px solid var(--text);
}
.btn-primary:hover:not(:disabled) {
  opacity: 0.85;
}
.btn-primary:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
.btn-secondary {
  background: var(--bg);
  color: var(--text);
  border: 1px solid var(--border-strong);
}
.btn-secondary:hover {
  background: var(--bg-muted);
}
.form-error {
  color: #d44;
  font-size: 12px;
  margin-top: 8px;
}
</style>
