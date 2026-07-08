import { MinimaxProvider } from './MinimaxProvider.js';
import { OpenAIProvider } from './OpenAIProvider.js';
import { KimiProvider } from './KimiProvider.js';

export const PROVIDERS = {
  minimax: {
    id: 'minimax',
    envKey: 'MINIMAX_API_KEY',
    label: 'MiniMax',
    ctor: MinimaxProvider
  },
  openai: {
    id: 'openai',
    envKey: 'OPENAI_API_KEY',
    label: 'OpenAI',
    ctor: OpenAIProvider
  },
  kimi: {
    id: 'kimi',
    envKey: 'KIMI_API_KEY',
    label: 'KIMI',
    ctor: KimiProvider
  }
};

export function buildProvider(providerId, env, model) {
  const spec = PROVIDERS[providerId];
  if (!spec) throw new Error(`Unknown provider: ${providerId}`);
  const apiKey = env[spec.envKey];
  if (!apiKey) throw new Error(`Provider "${providerId}" not configured (missing ${spec.envKey})`);
  return new spec.ctor({ apiKey, model });
}

export function listAvailableProviders(env) {
  return Object.values(PROVIDERS)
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
}