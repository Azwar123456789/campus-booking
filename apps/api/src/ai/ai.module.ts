import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EnvironmentVariables } from '../config/env.validation';
import { StudentsModule } from '../students/students.module';
import { AiSummariesController } from './ai-summaries.controller';
import { AiSummariesService } from './ai-summaries.service';
import { AI_PROVIDER, AiProvider } from './providers/ai-provider';
import { FakeAiProvider } from './providers/fake-provider';
import { OllamaProvider, OpenAiProvider } from './providers/http-providers';

/** Picks the AI provider from AI_PROVIDER at startup (ADR-030). `disabled` gives null → 503. */
export function createAiProvider(
  config: ConfigService<EnvironmentVariables, true>,
): AiProvider | null {
  const kind = config.get('AI_PROVIDER', { infer: true });
  const model = config.get('AI_MODEL', { infer: true });
  const baseUrl = config.get('AI_BASE_URL', { infer: true });
  const timeout = config.get('AI_TIMEOUT_MS', { infer: true });
  switch (kind) {
    case 'fake':
      return new FakeAiProvider();
    case 'ollama':
      return new OllamaProvider(
        model ?? 'llama3.2:3b',
        baseUrl ?? 'http://localhost:11434',
        timeout,
      );
    case 'openai': {
      const key = config.get('AI_API_KEY', { infer: true });
      if (!key)
        throw new Error('AI_API_KEY must be set when AI_PROVIDER=openai');
      return new OpenAiProvider(
        model ?? 'gpt-4o-mini',
        baseUrl ?? 'https://api.openai.com/v1',
        key,
        timeout,
      );
    }
    default:
      return null;
  }
}

@Module({
  imports: [StudentsModule],
  controllers: [AiSummariesController],
  providers: [
    AiSummariesService,
    {
      provide: AI_PROVIDER,
      inject: [ConfigService],
      useFactory: createAiProvider,
    },
  ],
})
export class AiModule {}
