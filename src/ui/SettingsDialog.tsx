import { useEffect, useState } from 'react';
import { DEFAULT_ENGINE_SETTINGS, type EngineSettings } from '../ai/types';
import { useSimulation } from '../simulation/store';
import { CloseIcon } from './icons';

interface SettingsDialogProps {
  onClose: () => void;
}

export function SettingsDialog({ onClose }: SettingsDialogProps) {
  const engine = useSimulation((state) => state.engine);
  const setEngine = useSimulation((state) => state.setEngine);
  const [draft, setDraft] = useState<EngineSettings>(engine);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const update = (partial: Partial<EngineSettings>) => {
    setDraft((current) => ({ ...current, ...partial }));
  };

  const save = () => {
    setEngine(draft);
    onClose();
  };

  return (
    <div
      className="scrim"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="dialog" role="dialog" aria-modal="true" aria-labelledby="settings-title" style={{ position: 'relative' }}>
        <button type="button" className="icon-button dialog-close" onClick={onClose} aria-label="Close settings">
          <CloseIcon />
        </button>
        <p className="eyebrow">Decision engine</p>
        <h2 id="settings-title">Who is thinking?</h2>
        <p className="lede">
          The rule engine always has the final say. The decision engine only proposes the next action.
          Mock mode is deterministic, offline, and is the default. Live mode is optional.
        </p>

        <div className="settings-grid">
          <div className="settings-field full">
            <label htmlFor="engine-mode">Mode</label>
            <div className="segmented" id="engine-mode">
              <button
                type="button"
                className={draft.mode === 'mock' ? 'active' : ''}
                onClick={() => update({ mode: 'mock' })}
                aria-pressed={draft.mode === 'mock'}
              >
                Mock / heuristic · no API key
              </button>
              <button
                type="button"
                className={draft.mode === 'live' ? 'active' : ''}
                onClick={() => update({ mode: 'live' })}
                aria-pressed={draft.mode === 'live'}
              >
                Live LLM · optional
              </button>
            </div>
          </div>

          <div className="settings-field full">
            <label htmlFor="engine-endpoint">Chat-completions endpoint</label>
            <input
              id="engine-endpoint"
              value={draft.endpoint}
              onChange={(event) => update({ endpoint: event.target.value })}
              placeholder="https://api.openai.com/v1/chat/completions"
              spellCheck={false}
            />
            <small>
              Any OpenAI-compatible endpoint works. If the request fails or times out, Pip falls back
              to the mock planner and surfaces the warning.
            </small>
          </div>

          <div className="settings-field">
            <label htmlFor="engine-model">Model</label>
            <input
              id="engine-model"
              value={draft.model}
              onChange={(event) => update({ model: event.target.value })}
              placeholder="gpt-4o-mini"
              spellCheck={false}
            />
          </div>

          <div className="settings-field">
            <label htmlFor="engine-key">API key · session only</label>
            <input
              id="engine-key"
              type="password"
              value={draft.apiKey}
              onChange={(event) => update({ apiKey: event.target.value })}
              placeholder="Optional for local endpoints"
              autoComplete="off"
              spellCheck={false}
            />
            <small>Held in memory for this tab. Never written to localStorage, logs, or the repo.</small>
          </div>

          <div className="settings-field">
            <label htmlFor="engine-temp">Temperature · {draft.temperature.toFixed(2)}</label>
            <input
              id="engine-temp"
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={draft.temperature}
              onChange={(event) => update({ temperature: Number(event.target.value) })}
            />
          </div>

          <div className="settings-field">
            <label htmlFor="engine-timeout">Timeout (ms)</label>
            <input
              id="engine-timeout"
              type="number"
              min={2000}
              max={60000}
              step={1000}
              value={draft.timeoutMs}
              onChange={(event) => update({ timeoutMs: Number(event.target.value) })}
            />
          </div>
        </div>

        <div className="dialog-actions">
          <button
            type="button"
            className="ghost-button"
            onClick={() => setDraft({ ...DEFAULT_ENGINE_SETTINGS, apiKey: draft.apiKey })}
          >
            Reset defaults
          </button>
          <span style={{ flex: 1 }} />
          <button type="button" className="ghost-button" onClick={onClose}>Cancel</button>
          <button type="button" className="primary-button" onClick={save}>Save engine</button>
        </div>
      </div>
    </div>
  );
}
