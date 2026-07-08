/**
 * Split provider content into (thinking, content) when the model wraps its
 * reasoning in 冬...冬. Uses simple indexOf for maximum robustness across
 * Cloudflare Pages bundlers, minifiers, and runtimes.
 *
 * Returns { thinking, content } where thinking is empty string if absent.
 */
const THINK_OPEN_TAGS = ['冬', 'thinking', 'reasoning'];
const THINK_CLOSE_TAGS = ['冬', 'thinking', 'reasoning'];

export function splitThinking(raw) {
  if (!raw) return { thinking: '', content: '' };

  // Find the start of a leading thinking block. Tolerate "<think>", "<think ",
  // "<think\n", and case variants.
  const openRe = /<\s*(think|thinking|reasoning)\b[^>]*>/i;
  const closeRe = /<\s*\/\s*(think|thinking|reasoning)\s*>/i;

  const openMatch = openRe.exec(raw);
  if (!openMatch) return { thinking: '', content: raw };

  const contentStart = openMatch.index + openMatch[0].length;
  const closeMatch = closeRe.exec(raw.slice(contentStart));
  if (!closeMatch) return { thinking: '', content: raw };

  const thinking = raw.slice(contentStart, contentStart + closeMatch.index).trim();
  const content = raw.slice(contentStart + closeMatch.index + closeMatch[0].length).trim();
  return { thinking, content };
}
