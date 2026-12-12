import { buildMessages, parseDecisionContent } from './prompt';
import type { Decision, DecisionContext, EngineSettings } from './types';

export class LlmDecisionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'LlmDecisionError';
  }
}

export function chatCompletionsUrl(endpoint: string): string {
  const trimmed = endpoint.trim().replace(/\/+$/, '');
  if (!trimmed) throw new LlmDecisionError('No live endpoint is configured.');
  if (trimmed.endsWith('/chat/completions')) return trimmed;
  if (/\/v\d+$/.test(trimmed)) return `${trimmed}/chat/completions`;
  return `${trimmed}/v1/chat/completions`;
}

function extractAssistantContent(payload: unknown): string {
  if (!payload || typeof payload !== 'object') {
    throw new LlmDecisionError('The live endpoint returned an empty response.');
  }
  const record = payload as Record<string, unknown>;
  const choices = record.choices;
  if (Array.isArray(choices) && choices.length > 0) {
    const first = choices[0] as Record<string, unknown>;
    const message = first.message as Record<string, unknown> | undefined;
    const content = message?.content;
    if (typeof content === 'string' && content.trim()) return content;
    if (Array.isArray(content)) {
      const text = content
        .map((part) => (part && typeof part === 'object' && 'text' in part
          ? String((part as { text: unknown }).text)
          : ''))
        .join('');
      if (text.trim()) return text;
    }
    if (typeof first.text === 'string' && first.text.trim()) return first.text;
  }
  if (typeof record.response === 'string' && record.response.trim()) return record.response;
  if (typeof record.output_text === 'string' && record.output_text.trim()) return record.output_text;
  if (typeof record.content === 'string' && record.content.trim()) return record.content;
  throw new LlmDecisionError('The live response did not contain assistant text.');
}

export async function decideWithLlm(
  context: DecisionContext,
  settings: EngineSettings,
): Promise<Decision> {
  if (!settings.endpoint.trim()) throw new LlmDecisionError('No live endpoint is configured.');
  if (settings.mode !== 'live') throw new LlmDecisionError('The live engine is not selected.');

  const started = performance.now();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), settings.timeoutMs);
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };
  if (settings.apiKey.trim()) headers.Authorization = `Bearer ${settings.apiKey.trim()}`;

  try {
    const response = await fetch(chatCompletionsUrl(settings.endpoint), {
      method: 'POST',
      headers,
      signal: controller.signal,
      body: JSON.stringify({
        model: settings.model,
        temperature: settings.temperature,
        messages: buildMessages(context),
        stream: false,
      }),
    });

    if (!response.ok) {
      let detail = '';
      try {
        const body = await response.json() as Record<string, unknown>;
        const error = body.error;
        if (error && typeof error === 'object' && 'message' in error) {
          detail = String((error as { message: unknown }).message);
        } else if (typeof body.message === 'string') {
          detail = body.message;
        }
      } catch {
        // The status code is enough when the body is not JSON.
      }
      throw new LlmDecisionError(
        `Live model returned ${response.status}${detail ? `: ${detail}` : ''}.`,
      );
    }

    const payload = await response.json();
    const content = extractAssistantContent(payload);
    const intent = parseDecisionContent(content);
    return {
      intent,
      raw: content,
      source: 'live',
      model: settings.model,
      latencyMs: Math.round(performance.now() - started),
    };
  } catch (error) {
    if ((error as Error).name === 'AbortError') {
      throw new LlmDecisionError(`Live model timed out after ${settings.timeoutMs} ms.`);
    }
    if (error instanceof LlmDecisionError) throw error;
    throw new LlmDecisionError(`Live model request failed: ${(error as Error).message}`);
  } finally {
    clearTimeout(timeout);
  }
}
