# CPA Tax Knowledge Site

A static knowledge website for the **CPA Australia Tax Study Guide 2026-27** course — 14 modules, 121 chapters in Traditional Chinese.

## Stack

- **Vite** + **Vue 3** + **Vue Router 4**
- **marked** for Markdown rendering
- Static output → **Cloudflare Pages**
- Linear-inspired minimal design (white/black) with optional dark mode

## Project Structure

```
cpa-tax-site/
├── public/
│   ├── content.json        # Module/chapter index
│   ├── chapters/           # Per-chapter JSON content
│   │   └── {module}/{chapter}.json
│   └── _redirects          # SPA fallback → /index.html
├── scripts/
│   └── build-content.js    # Generate content.json + chapters/ from /cpa-tax-2027
├── src/
│   ├── App.vue
│   ├── router.js
│   ├── main.js
│   ├── styles/main.css
│   └── views/
│       ├── Home.vue       # Course landing + module grid
│       ├── Module.vue     # Module page (chapter list)
│       └── Chapter.vue    # Chapter reader
├── index.html
├── wrangler.toml          # Cloudflare Pages config
├── vite.config.js
└── package.json
```

## Build & Deploy

```bash
# 1. Build content from source markdown
node scripts/build-content.js

# 2. Build the static site
npm run build

# 3. Deploy to Cloudflare Pages
CLOUDFLARE_API_TOKEN=xxx CLOUDFLARE_ACCOUNT_ID=xxx \
  npx wrangler pages deploy dist --project-name cpa-tax-knowledge --branch main
```

## Live

- 🌐 https://cpa-tax-knowledge.pages.dev

## Features

- ✅ Linear-style minimal design (white/black with optional dark mode)
- ✅ Module grid + sidebar navigation
- ✅ Sidebar **search** across all 121 chapters
- ✅ **prev/next** chapter navigation
- ✅ Per-chapter JSON lazy loading (4MB total content)
- ✅ **CPA Pi Agent** — floating chat widget backed by an Adapter-pattern
  provider chain (Minimax / OpenAI / KIMI) with RAG over the full course.
- ✅ Fully responsive
- ✅ Static, deployable to any static host

## CPA Pi Agent (chat widget)

Bottom-right launcher opens a tutor panel. Each user message is routed
through `functions/api/chat.js`, which:

1. Builds an in-memory chapter index from `/content.json` (zh) or
   `/content-en.json` (en).
2. Retrieves top-K chapters by keyword overlap.
3. Calls the selected provider (Adapter) with the chapter excerpts in the
   system prompt.
4. Returns the answer plus the source chapters.

### Provider Adapter pattern

All providers extend `BaseProvider` and expose the same interface
(`chat`, `name`, `defaultModel`, `availableModels`). Add a new provider by
dropping one file in `functions/_lib/providers/`:

- `BaseProvider.js` — abstract base
- `MinimaxProvider.js` — `api.minimax.io` (OpenAI-compatible)
- `OpenAIProvider.js` — `api.openai.com`
- `KimiProvider.js` — `api.moonshot.cn`
- `index.js` — registry, env-key mapping, `buildProvider(id, env, model)`

Configure providers via Cloudflare Pages secrets (no code change to switch):

```bash
printf 'sk-...' | wrangler pages secret put MINIMAX_API_KEY --project-name=cpa-tax-knowledge
printf 'sk-...' | wrangler pages secret put OPENAI_API_KEY  --project-name=cpa-tax-knowledge
printf 'sk-...' | wrangler pages secret put KIMI_API_KEY     --project-name=cpa-tax-knowledge
printf 'minimax' | wrangler pages secret put DEFAULT_PROVIDER --project-name=cpa-tax-knowledge
```

`GET /api/chat` returns the list of providers with configured keys; the UI
hides the provider dropdown if the list is empty.

### Endpoints

- `GET  /api/chat`            → provider list + default
- `POST /api/chat`            → `{ message, provider, model?, lang, history? }` → `{ ok, content, sources, usage, elapsed_ms }`

### Adding a new provider

1. `functions/_lib/providers/MyProvider.js`
2. Register it in `functions/_lib/providers/index.js`
3. Set the env key in Cloudflare Pages secrets

No frontend or RAG changes needed.
