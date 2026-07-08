import { BaseProvider } from './BaseProvider.js';

/**
 * Moonshot KIMI provider.
 * Endpoint: POST https://api.moonshot.cn/v1/chat/completions.
 * Env: KIMI_API_KEY.
 */
export class KimiProvider extends BaseProvider {
  constructor(cfg = {}) {
    super(cfg);
    this._baseUrl = this.baseUrlOverride || 'https://api.moonshot.cn';
  }
  name() { return 'kimi'; }
  defaultModel() { return 'moonshot-v1-8k'; }
  availableModels() {
    return [
      'moonshot-v1-8k',
      'moonshot-v1-32k',
      'moonshot-v1-128k'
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
      throw new Error(`KIMI ${res.status}: ${errText.slice(0, 300)}`);
    }
    const data = await res.json();
    return {
      content: data.choices?.[0]?.message?.content || '',
      usage: data.usage,
      model: data.model || this.currentModel()
    };
  }
}