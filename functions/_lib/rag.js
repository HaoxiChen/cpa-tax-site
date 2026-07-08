/**
 * Lightweight RAG over chapter JSON files served by the SPA.
 *
 * Multi-course support: each course has its own in-memory index, keyed by
 * course slug. Indices are lazy-loaded and cached on globalThis so they
 * survive across module re-evaluations (Cloudflare Pages Functions).
 *
 * Course manifests live at /content-{slug}.json and chapters at
 * /chapters-{slug}/{module}/{chapter}.json.
 */

const INDEX_MAP_KEY = '__cpa_course_indices__';

/**
 * @returns {Map<string, Array>}
 */
function getIndexMap() {
  if (!globalThis[INDEX_MAP_KEY]) globalThis[INDEX_MAP_KEY] = new Map();
  return globalThis[INDEX_MAP_KEY];
}

/**
 * Load (or reload) the index for a given course slug.
 * @param {Request} request — original request (used to resolve same-origin URLs)
 * @param {string} courseSlug — e.g., 'taxation'
 */
export async function loadIndex(request, courseSlug) {
  if (!courseSlug) throw new Error('courseSlug is required');

  const manifestUrl = new URL(`/content-${courseSlug}.json`, request.url);
  const manifestRes = await fetch(manifestUrl.toString());
  if (!manifestRes.ok) {
    throw new Error(`Failed to load manifest for course "${courseSlug}": HTTP ${manifestRes.status}`);
  }
  const manifest = await manifestRes.json();

  const base = `/chapters-${courseSlug}`;
  const map = getIndexMap();
  const index = [];
  map.set(courseSlug, index);

  for (const mod of manifest.list || []) {
    for (const ch of mod.chapters || []) {
      try {
        const chapterUrl = new URL(`${base}/${ch.slug}.json`, request.url);
        const r = await fetch(chapterUrl.toString());
        if (!r.ok) continue;
        const data = await r.json();
        index.push({
          number: ch.number,
          title: ch.title,
          title_en: ch.title_en || null,
          slug: ch.slug,
          module: mod.slug,
          moduleName: mod.name,
          content: data.content || ''
        });
      } catch {
        // skip broken chapter
      }
    }
  }
  return index.length;
}

function tokenize(text) {
  const out = new Set();
  if (!text) return out;
  const lowered = text.toLowerCase();
  const ascii = lowered.match(/[a-z0-9][a-z0-9_-]*/g) || [];
  for (const w of ascii) if (w.length >= 2) out.add(w);
  const cjk = lowered.match(/[\u4e00-\u9fff]/g) || [];
  for (const c of cjk) out.add(c);
  return out;
}

function plain(s) {
  return s
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`[^`]*`/g, ' ')
    .replace(/[#*_~|>]/g, ' ')
    .replace(/\|/g, ' ')
    .replace(/\[(.+?)\]\((.+?)\)/g, '$1')
    .replace(/\s+/g, ' ');
}

function score(chapter, queryTokens) {
  const tokens = tokenize(plain(`${chapter.title} ${chapter.content}`));
  let matched = 0;
  for (const qt of queryTokens) if (tokens.has(qt)) matched += 1;
  if (!matched) return 0;
  return matched / Math.sqrt(queryTokens.size + 1);
}

/**
 * Retrieve top-K chunks from a specific course's index.
 * @param {string} query
 * @param {string} courseSlug
 * @param {number} k
 */
export async function retrieve(query, courseSlug, k = 4) {
  const map = getIndexMap();
  const index = map.get(courseSlug);
  if (!index || !index.length) {
    throw new Error(`Index for course "${courseSlug}" not loaded. Call loadIndex first.`);
  }
  const queryTokens = tokenize(query);
  if (!queryTokens.size) return [];

  const scored = index.map(ch => ({ ch, s: score(ch, queryTokens) }));
  scored.sort((a, b) => b.s - a.s);

  return scored.slice(0, k)
    .filter(x => x.s > 0)
    .map(x => ({
      title: x.ch.title_en || x.ch.title,
      number: x.ch.number,
      module: x.ch.moduleName,
      source: `${x.ch.module}/${x.ch.slug.split('/').pop()}`,
      content: x.ch.content.slice(0, 3500),
      score: x.s
    }));
}

// English module-name overrides for each known course.
// Currently only 'taxation' is live; add more here as courses come online.
const MODULE_EN = {
  '01-模块一-所得税基础': 'Foundation of Income Tax',
  '02-模块二-员工福利与附加福利税': 'Employee Benefits & Fringe Benefits Tax',
  '03-模块三-经营所得': 'Business Income',
  '04-模块四-扣除项目': 'Deductions',
  '05-模块五-资本利得税': 'Capital Gains Tax',
  '06-模块六-资产折旧': 'Depreciation of Assets',
  '07-模块七-合伙与信托': 'Partnerships & Trusts',
  '08-模块八-公司税务': 'Company Taxation',
  '09-模块九-商品与服务税': 'Goods & Services Tax (GST)',
  '10-模块十-外籍人士税务': 'Foreign Residents Taxation',
  '11-模块十一-税务管理与合规': 'Tax Administration & Compliance',
  '12-模块十二-养老金与社保': 'Superannuation & Social Security',
  '13-模块十三-税务规划': 'Tax Planning',
  '14-模块十四-综合案例': 'Comprehensive Case Studies'
};

export function moduleNameEn(slug) {
  return MODULE_EN[slug] || slug;
}

export function buildSystemPrompt(chunks, courseSlug) {
  const courseNote = courseSlug
    ? ` The user is currently studying the "${courseSlug}" course.`
    : '';

  const header = `You are a supplementary Q&A helper for the Australian CPA course "${courseSlug || ''}" (FY 2026-27).${courseNote} You are NOT a tutor — your job is to help users clarify something they have already read in the course material, not to teach from scratch. You answer in English. Be concise and always cite chapter numbers when relevant.
If the question is outside Australian tax or this course, say you don't know.
Use the provided chapter excerpts as the primary source of facts. Quote or paraphrase from them.
At the end of each answer, list the chapter sources you used as a "Sources:" block.

--- Retrieved chapters ---`;

  if (!chunks.length) {
    return `You are a supplementary Q&A helper for the Australian CPA course "${courseSlug || ''}" (FY 2026-27).${courseNote} You are NOT a tutor. You answer in English. Be concise.
If the question is outside this course, say you don't know.
No relevant chapter was retrieved — answer from general knowledge but say "No exact chapter match; this is a general answer."`;
  }

  const context = chunks.map((c, i) =>
    `[#${i + 1}] ${c.module} / ${c.number} ${c.title}\n${c.content}`
  ).join('\n\n');

  return `${header}\n${context}`;
}
