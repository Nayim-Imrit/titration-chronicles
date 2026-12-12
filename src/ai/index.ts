import { decideMock } from './mock';
import { decideWithLlm } from './live';
import type { Decision, DecisionContext, EngineSettings } from './types';

export * from './types';
export * from './prompt';
export * from './mock';
export * from './live';
export * from './resolveIntent';

export async function decideNextAction(
  context: DecisionContext,
  settings: EngineSettings,
): Promise<Decision> {
  if (settings.mode === 'live') {
    try {
      return await decideWithLlm(context, settings);
    } catch (error) {
      const fallback = decideMock(context);
      return {
        ...fallback,
        error: (error as Error).message,
      };
    }
  }
  return decideMock(context);
}
