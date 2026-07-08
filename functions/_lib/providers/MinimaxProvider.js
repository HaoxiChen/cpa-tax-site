import { BaseProvider } from './BaseProvider.js';

/**
 * MiniMax provider.
 * Endpoint: POST {baseUrl}/v1/chat/completions (OpenAI-compatible).
 * Env: MINIMAX_API_KEY.
 */
export class MinimaxProvider extends BaseProvider {
  constructor(cfg = {}) {
    super(cfg);
    this._baseUrl = this.baseUrlOverride || 'https://api.minimax.io';
  }
  name() { return 'minimax'; }
  defaultModel() { return 'MiniMax-M2.7-highspeed'; }
  availableModels() {
    return [
      'MiniMax-M2.7-highspeed',
      'MiniMax-M2.7',
      'MiniMax-M3'
    ];
  }
  async chat({ system, messages = [], temperature = 0.4, max_tokens = 1024 }) {
    const body = {
      model: this.currentModel(),
      temperature,
      max_tokens,
      messages: [
        ...(system ? [{ role: 'system', content: system }] : []),
        ...messages
      ]
    };
    const res = await fetch(`${this._baseUrl}/v1/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${this.apiKey}`
      },
      body: JSON.stringify(body)
    });
    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`MiniMax ${res.status}: ${errText.slice(0, 300)}`);
    }
    const data = await res.json();
    return {
      content: data.choices?.[0]?.message?.content || '',
      usage: data.usage,
      model: data.model || this.currentModel()
    };
  }

  async *chatStream({ system, messages = [], temperature = 0.4, max_tokens = 1024 }) {
    const body = {
      model: this.currentModel(),
      temperature,
      max_tokens,
      stream: true,
      messages: [
        ...(system ? [{ role: 'system', content: system }] : []),
        ...messages
      ]
    };
    const res = await fetch(`${this._baseUrl}/v1/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${this.apiKey}`
      },
      body: JSON.stringify(body)
    });
    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`MiniMax ${res.status}: ${errText.slice(0, 300)}`);
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let done = false;
    let thinking = '';

    while (!done) {
      const { value, done: d } = await reader.read();
      done = d;
      if (value) {
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';
        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;
          const data = line.slice(6).trim();
          if (data === '[DONE]') { done = true; break; }
          try {
            const parsed = JSON.parse(data);
            const delta = parsed.choices?.[0]?.delta?.content || '';
            if (delta) {
              thinking += delta;
              // Extract thinking block from accumulated text (冬...冬)
              const { thinking: t } = splitThinkingText(thinking);
              yield { content: delta, thinking: t || thinking };
            }
          } catch {}
        }
      }
    }
  }
}

/**
 * Extract thinking block from raw content (matches 冬...冬 format).
 */
function splitThinkingText(text) {
  const thinkOpen = text.indexOf('冬');
  const thinkClose = text.lastIndexOf('冬');
  if (thinkOpen !== -1 && thinkClose !== -1 && thinkOpen < thinkClose) {
    return {
      thinking: text.slice(thinkOpen, thinkClose + 1),
      content: text.slice(0, thinkOpen) + text.slice(thinkClose + 1)
    };
  }
  return { thinking: '', content: text };
}