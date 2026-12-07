import { AiPrompt, AiProvider, AiProviderError } from './ai-provider';

async function postJson(
  url: string,
  body: unknown,
  timeoutMs: number,
  headers: Record<string, string> = {},
): Promise<unknown> {
  let response: Response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...headers },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (error) {
    throw new AiProviderError(`AI request failed: ${(error as Error).message}`);
  }
  if (!response.ok) {
    throw new AiProviderError(`AI request failed with HTTP ${response.status}`);
  }
  return response.json();
}

/** Local model through Ollama's chat API. Free, no data leaves the machine (development). */
export class OllamaProvider implements AiProvider {
  readonly name = 'ollama' as const;

  constructor(
    readonly model: string,
    private readonly baseUrl: string,
    private readonly timeoutMs: number,
  ) {}

  async generate(prompt: AiPrompt): Promise<string> {
    const json = (await postJson(
      `${this.baseUrl}/api/chat`,
      {
        model: this.model,
        stream: false,
        options: { temperature: 0.3 },
        messages: [
          { role: 'system', content: prompt.system },
          { role: 'user', content: prompt.user },
        ],
      },
      this.timeoutMs,
    )) as { message?: { content?: unknown } };
    const text = json.message?.content;
    if (typeof text !== 'string') {
      throw new AiProviderError('Unexpected response from Ollama');
    }
    return text;
  }
}

/** Any OpenAI-compatible chat completions API (OpenAI, Azure OpenAI, a local gateway). */
export class OpenAiProvider implements AiProvider {
  readonly name = 'openai' as const;

  constructor(
    readonly model: string,
    private readonly baseUrl: string,
    private readonly apiKey: string,
    private readonly timeoutMs: number,
  ) {}

  async generate(prompt: AiPrompt): Promise<string> {
    const json = (await postJson(
      `${this.baseUrl}/chat/completions`,
      {
        model: this.model,
        temperature: 0.3,
        messages: [
          { role: 'system', content: prompt.system },
          { role: 'user', content: prompt.user },
        ],
      },
      this.timeoutMs,
      { authorization: `Bearer ${this.apiKey}` },
    )) as { choices?: { message?: { content?: unknown } }[] };
    const text = json.choices?.[0]?.message?.content;
    if (typeof text !== 'string') {
      throw new AiProviderError('Unexpected response from the AI API');
    }
    return text;
  }
}
