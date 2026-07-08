/**
 * BaseProvider — abstract interface (Adapter pattern)
 *
 * All concrete LLM providers must implement:
 *   - chat({ system, messages, temperature, max_tokens }) -> { content, usage }
 *   - name() -> string (provider id used in UI / config)
 *   - defaultModel() -> string
 *   - availableModels() -> string[]
 *
 * Each provider is fully independent of routing, RAG, or UI. To add a new
 * provider: create a new file, extend this base, and register it in index.js.
 */
export class BaseProvider {
  constructor(cfg = {}) {
    if (!cfg.apiKey) {
      throw new Error(`[${this.name()}] apiKey is required`);
    }
    this.apiKey = cfg.apiKey;
    this.modelOverride = cfg.model || null;
    this.baseUrlOverride = cfg.baseUrl || null;
  }

  name() { throw new Error('not implemented'); }
  defaultModel() { throw new Error('not implemented'); }
  availableModels() { return [this.defaultModel()]; }
  currentModel() { return this.modelOverride || this.defaultModel(); }

  async chat(req) { throw new Error('not implemented'); }

  /**
   * Streaming chat — yields { thinking?, content? } chunks.
   * Override in subclasses that support SSE.
   * Default: call chat() and yield the result as a single chunk.
   */
  async *chatStream(req) {
    const result = await this.chat(req);
    yield { content: result.content, thinking: '' };
  }
}