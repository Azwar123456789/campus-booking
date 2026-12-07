/** One chat-style request: fixed instructions plus the data to work on. */
export interface AiPrompt {
  system: string;
  user: string;
}

/**
 * A text generator behind a small interface, so the model can be swapped (local in development,
 * external in production, fake in tests) without touching the service (Introduction: AI model options).
 */
export interface AiProvider {
  readonly name: 'fake' | 'ollama' | 'openai';
  readonly model: string;
  generate(prompt: AiPrompt): Promise<string>;
}

export const AI_PROVIDER = Symbol('AI_PROVIDER');

/** Thrown for every provider failure (network, timeout, bad response), so the service can answer 503. */
export class AiProviderError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AiProviderError';
  }
}
