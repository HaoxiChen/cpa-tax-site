// API client for the comments backend
const API_BASE = 'https://cpa-tax-comments.roger-chen.workers.dev';

export async function getComments(chapterSlug) {
  try {
    const res = await fetch(`${API_BASE}/api/comments?chapter=${encodeURIComponent(chapterSlug)}`);
    if (!res.ok) return { comments: [], total: 0, error: true };
    return await res.json();
  } catch (e) {
    console.error('Failed to load comments:', e);
    return { comments: [], total: 0, error: true };
  }
}

export async function postComment(chapterSlug, author, content, parentId = null) {
  const res = await fetch(`${API_BASE}/api/comments`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chapter: chapterSlug,
      parent_id: parentId,
      author,
      content
    })
  });
  return await res.json();
}

export async function upvote(id) {
  const res = await fetch(`${API_BASE}/api/comments/${id}/upvote`, {
    method: 'POST'
  });
  return await res.json();
}
