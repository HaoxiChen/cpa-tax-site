/**
 * POST /api/chat
 *
 * Request:
 *   {
 *     message:  string  — user question (used to detect language)
 *     history:  array   — previous turns
 *     provider: string  — optional override; defaults to env.DEFAULT_PROVIDER
 *     model:    string  — optional model override
 *   }
 *
 * Response (JSON):
 *   { ok, provider, model, content, thinking, sources, usage, elapsed_ms }
 *
 * Response (SSE, streaming-capable providers):
 *   Content-Type: text/event-stream
 *   data: {"thinking":"..."}
 *   data: {"thinking":"..."}
 *   ...
 *   data: [DONE]
 *
 * Flow:
 *   1. Auto-detect language from the message (zh | en)
 *   2. RAG: retrieve top-K chapters from in-memory index
 *   3. Build language-matched system prompt
 *   4. Use streaming if provider supports chatStream()
 *   5. SSE stream thinking chunks; fallback to JSON response
 */
import { buildProvider, PROVIDERS } from '../_lib/providers/index.js';
import { loadIndex, retrieve, buildSystemPrompt, moduleNameEn } from '../_lib/rag.js';
import { splitThinking } from '../_lib/splitThinking.js';

export async function onRequestPost(context) {
  const { request, env } = context;

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ ok: false, error: 'Invalid JSON body' }, 400);
  }

  const message = (body.message || '').trim();
  const providerId = body.provider || env.DEFAULT_PROVIDER || 'minimax';
  const modelOverride = body.model || null;
  const history = Array.isArray(body.history) ? body.history.slice(-10) : [];
  // Multi-course: client sends `course` (slug). Default to 'taxation' for safety.
  const courseSlug = (body.course || body.locale || 'taxation').toString().trim().toLowerCase() || 'taxation';

  if (!message) {
    return json({ ok: false, error: 'message is required' }, 400);
  }
  if (message.length > 4000) {
    return json({ ok: false, error: 'message too long (max 4000 chars)' }, 400);
  }
  if (!PROVIDERS[providerId]) {
    return json({ ok: false, error: `Unknown provider: ${providerId}` }, 400);
  }

  // Load the requested course's index (lazy + cached per course).
  try {
    await loadIndex(request, courseSlug);

    const chunks = await retrieve(message, courseSlug, 4);
    const system = buildSystemPrompt(chunks, courseSlug);
    const provider = buildProvider(providerId, env, modelOverride);

    // Try streaming first (SSE), fall back to JSON
    if (typeof provider.chatStream === 'function') {
      return streamSSE(provider, system, message, history, chunks, courseSlug, providerId);
    }

    // Fallback: JSON response
    const t0 = Date.now();
    const reply = await provider.chat({
      system,
      messages: [...history, { role: 'user', content: message }],
      temperature: 0.3,
      max_tokens: 1200
    });
    const elapsed = Date.now() - t0;
    const { content, thinking } = splitThinking(reply.content || '');

    return json({
      ok: true,
      provider: providerId,
      model: reply.model,
      course: courseSlug,
      content,
      thinking,
      usage: reply.usage || null,
      elapsed_ms: elapsed,
      sources: chunks.map(c => ({
        title: c.title,
        number: c.number,
        module: moduleNameEn(c.module),
        source: c.source
      }))
    });
  } catch (e) {
    console.error('chat error:', e, 'stack:', e.stack);
    return json({
      ok: false,
      error: e.message || String(e),
      stack: (e.stack || '').split('\n').slice(0, 3).join('\n'),
      hint: e.message?.includes('not configured')
        ? `Set the ${providerId.toUpperCase()}_API_KEY secret.`
        : undefined
    }, 500);
  }
}

/**
 * Stream response as SSE for progressive thinking display.
 */
async function streamSSE(provider, system, message, history, chunks, courseSlug, providerId) {
  const t0 = Date.now();
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (obj) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(obj)}\n\n`));
      };

      try {
        let fullContent = '';
        let fullThinking = '';
        const req = {
          system,
          messages: [...history, { role: 'user', content: message }],
          temperature: 0.3,
          max_tokens: 1200
        };

        for await (const chunk of provider.chatStream(req)) {
          if (chunk.content) fullContent += chunk.content;
          if (chunk.thinking) fullThinking = chunk.thinking;
          send({ thinking: fullThinking || fullContent.slice(0, 200) });
        }

        // Extract clean thinking block from accumulated content
        const { content, thinking } = splitThinking(fullContent);
        const elapsed = Date.now() - t0;

        // Send done marker
        send({ done: true });
        controller.enqueue(encoder.encode(`data: [DONE]\n\n`));

        // Send final response as last SSE event
        send({
          ok: true,
          provider: providerId,
          model: provider.currentModel(),
          course: courseSlug,
          content,
          thinking,
          elapsed_ms: elapsed,
          sources: chunks.map(c => ({
            title: c.title,
            number: c.number,
            module: moduleNameEn(c.module),
            source: c.source
          }))
        });
      } catch (e) {
        send({ error: e.message || 'stream error' });
      } finally {
        controller.close();
      }
    }
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Accel-Buffering': 'no'
    }
  });
}

/**
 * GET /api/chat — list configured providers.
 */
export async function onRequestGet(context) {
  const { env } = context;
  const providers = Object.values(PROVIDERS)
    .filter(spec => !!env[spec.envKey])
    .map(spec => {
      const instance = new spec.ctor({ apiKey: 'x' });
      return {
        id: spec.id,
        label: spec.label,
        defaultModel: instance.defaultModel(),
        models: instance.availableModels()
      };
    });
  return json({
    ok: true,
    defaultProvider: env.DEFAULT_PROVIDER || 'minimax',
    providers
  });
}

/**
 * Locale to index language.
 * English-only — always returns 'en'.
 */
function localeToLang() {
  return 'en';
}

function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store'
    }
  });
}
