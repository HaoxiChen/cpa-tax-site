import { BaseProvider } from './BaseProvider.js';

/**
 * OpenAI provider.
 * Endpoint: POST https://api.openai.com/v1/chat/completions.
 * Env: OPENAI_API_KEY.
 */
export class OpenAIProvider extends BaseProvider {
  constructor(cfg = {}) {
    super(cfg);
    this._baseUrl = this.baseUrlOverride || 'https://api.openai.com';
  }
  name() { return 'openai'; }
  defaultModel() { return 'gpt-4o-mini'; }
  availableModels() {
    return [
      'gpt-4o-mini',
      'gpt-4o',
      'gpt-4.1',
      'gpt-4.1-mini',
      'o4-mini'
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
      throw new Error(`OpenAI ${res.status}: ${errText.slice(0, 300)}`);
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
      throw new Error(`OpenAI ${res.status}: ${errText.slice(0, 300)}`);
    }
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let done = false;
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
            if (delta) yield { content: delta, thinking: '' };
          } catch {}
        }
      }
    }
  }
}