#!/usr/bin/env node
/**
 * Build script for CPA Tax content — English only.
 * (Per Kern 2026-07-07: removed zh-CN / zh-TW support.)
 *
 * Usage:
 *   node build-content.js           # build EN
 *   node build-content.js en        # build EN
 */
const fs = require('fs');
const path = require('path');

const SOURCE_EN = path.resolve(__dirname, '../../cpa-tax-2027-en');

// Extract title from first # heading in markdown content
function extractTitleFromMarkdown(content, chapterNum) {
  const m = content.match(/^#\s+(.+)/m);
  if (!m) return null;
  const title = m[1].trim();
  // Strip leading chapter number if present: "1.1 Title" -> "Title"
  return title.replace(/^\d+\.\d+\s+/, '');
}

function listMarkdown(sourceDir) {
  const results = [];
  const entries = fs.readdirSync(sourceDir, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.isDirectory() && /^\d{2}-/.test(entry.name)) {
      const moduleDir = path.join(sourceDir, entry.name);
      const files = fs.readdirSync(moduleDir);
      for (const file of files) {
        if (/^\d+\.\d+-.*\.md$/.test(file)) {
          results.push({
            module: entry.name,
            chapter: file,
            path: path.join(moduleDir, file)
          });
        }
      }
    }
  }
  return results;
}

function parseModule(moduleName) {
  const m = moduleName.match(/^(\d{2})-模块([一二三四五六七八九十]+)-(.+)$/);
  if (!m) return null;
  const ids = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10, 十一: 11, 十二: 12, 十三: 13, 十四: 14 };
  return {
    id: ids[m[2]] || parseInt(m[1]),
    name: m[3],
    name_zh: `模块${m[2]} ${m[3]}`
  };
}

function parseChapter(filename) {
  const m = filename.match(/^(\d+\.\d+)-(.+)\.md$/);
  if (!m) return null;
  return { number: m[1], title: m[2] };
}

function buildManifest(sourceDir, lang = 'zh') {
  const files = listMarkdown(sourceDir);
  const moduleMap = new Map();

  // English module names (used for EN manifest)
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

  for (const f of files) {
    const moduleInfo = parseModule(f.module);
    if (!moduleInfo) continue;
    const chapterInfo = parseChapter(f.chapter);
    if (!chapterInfo) continue;

    if (!moduleMap.has(moduleInfo.id)) {
      moduleMap.set(moduleInfo.id, {
        ...moduleInfo,
        name: lang === 'en' ? MODULE_EN[f.module] : moduleInfo.name,
        slug: f.module,
        chapters: []
      });
    }
    moduleMap.get(moduleInfo.id).chapters.push({
      number: chapterInfo.number,
      title: chapterInfo.title,
      title_en: lang === 'en' ? extractTitleFromMarkdown(fs.readFileSync(f.path, 'utf8'), chapterInfo.number) : null,
      slug: `${f.module}/${f.chapter.replace('.md', '')}`,
      chapterSlug: f.chapter.replace('.md', '')
    });
  }

  const modules = Array.from(moduleMap.values()).sort((a, b) => a.id - b.id);
  for (const mod of modules) {
    mod.chapters.sort((a, b) => parseFloat(a.number) - parseFloat(b.number));
  }
  return modules;
}

function buildIndex(modules, lang) {
  const totalChapters = modules.reduce((sum, m) => sum + m.chapters.length, 0);
  const titles = {
    zh: { title: 'CPA Tax Australia — 2026-27 Study Guide', subtitle: '澳大利亚 CPA 税法课程 · 简体中文' },
    en: { title: 'CPA Tax Australia — 2026-27 Study Guide', subtitle: 'Australian CPA Tax Course · English' }
  };
  return {
    generated: new Date().toISOString(),
    modules: modules.length,
    chapters: totalChapters,
    ...titles[lang],
    list: modules
  };
}

function buildLang(lang, sourceDir, chaptersDir, contentFile) {
  console.log(`\n=== Building ${lang.toUpperCase()} ===`);
  console.log('Source:', sourceDir);

  const modules = buildManifest(sourceDir, lang);
  const totalChapters = modules.reduce((sum, m) => sum + m.chapters.length, 0);
  console.log(`Found ${modules.length} modules, ${totalChapters} chapters`);

  fs.mkdirSync(path.dirname(contentFile), { recursive: true });
  fs.writeFileSync(contentFile, JSON.stringify(buildIndex(modules, lang), null, 2));
  console.log('Wrote:', contentFile);

  fs.mkdirSync(chaptersDir, { recursive: true });

  for (const mod of modules) {
    fs.mkdirSync(path.join(chaptersDir, mod.slug), { recursive: true });
    for (const ch of mod.chapters) {
      const filePath = path.join(sourceDir, ch.slug + '.md');
      if (!fs.existsSync(filePath)) {
        console.warn(`  WARNING: Missing file: ${filePath}`);
        continue;
      }
      const content = fs.readFileSync(filePath, 'utf8');
      const chapterTitle = lang === 'en' ? (extractTitleFromMarkdown(content, ch.number) || ch.title) : ch.title;
      fs.writeFileSync(
        path.join(chaptersDir, ch.slug + '.json'),
        JSON.stringify({ ...ch, title: chapterTitle, module: mod.slug, content }, null, 0)
      );
    }
    console.log(`  ${mod.slug}: ${mod.chapters.length} chapters`);
  }

  console.log(`Done. ${totalChapters} chapters for ${lang}.`);
  return totalChapters;
}

// Multi-course support: node build-content.js <course-slug>
// Defaults to 'taxation' if no argument.
const courseSlug = process.argv[2] || 'taxation';

const PUBLIC_DIR = path.resolve(__dirname, '../public');

buildLang('en', SOURCE_EN,
  path.join(PUBLIC_DIR, `chapters-${courseSlug}`),
  path.join(PUBLIC_DIR, `content-${courseSlug}.json`));

console.log(`\nBuild complete (course: ${courseSlug}, EN only).`);
