import type { EngineSettings } from '../ai/types';

export function engineLabel(engine: EngineSettings): string {
  return engine.mode === 'mock'
    ? 'Mock / heuristic'
    : `Live · ${engine.model || 'unconfigured model'}`;
}

export function truncate(value: string, length = 150): string {
  return value.length > length ? `${value.slice(0, length - 1)}…` : value;
}
