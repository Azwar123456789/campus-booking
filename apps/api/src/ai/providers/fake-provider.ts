import { AiPrompt, AiProvider } from './ai-provider';

/**
 * Deterministic stand-in for a model, used in tests and CI: the same input always gives the same
 * text, and no network is needed. It echoes the facts it received, so tests can see what was sent.
 */
export class FakeAiProvider implements AiProvider {
  readonly name = 'fake' as const;
  readonly model = 'fake-1';

  generate(prompt: AiPrompt): Promise<string> {
    const lines = prompt.user.split('\n').filter((l) => l.startsWith('- '));
    return Promise.resolve(
      `Opsummering (testmodel) baseret på ${lines.length} registrerede lektioner. ` +
        'Fokusér på de emner, læreren har noteret flest gange.',
    );
  }
}
