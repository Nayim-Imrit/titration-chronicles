import { useState, type CSSProperties } from 'react';
import { RULEBOOK } from '../rules/rulebook';
import { DEFAULT_SCENARIO_ID, SCENARIOS } from '../simulation/scenarios';
import { FlaskIcon, PlayIcon } from './icons';

interface StartScreenProps {
  onEnter: (scenarioId: string) => void;
}

export function StartScreen({ onEnter }: StartScreenProps) {
  const [selected, setSelected] = useState(DEFAULT_SCENARIO_ID);

  return (
    <div className="scrim start-screen" role="dialog" aria-modal="true" aria-labelledby="start-title">
      <div className="start-inner">
        <div className="start-copy">
          <div className="start-eyebrow">A cinematic chemistry lab</div>
          <h1 className="start-title" id="start-title">
            The Titration<br /><em>Chronicles</em>
          </h1>
          <p className="start-lede">
            Pip is a small lab partner with a large enthusiasm for shortcuts. You have a bench,
            a burette, and a deterministic safety rule engine that refuses to negotiate.
            Watch Pip learn — or take the controls and show how it is done.
          </p>
          <div className="start-rules">
            <div className="start-rule">
              <span>01 · SAFETY</span>
              <p>{RULEBOOK.length} pure-TypeScript rules block unsafe intent before chemistry runs.</p>
            </div>
            <div className="start-rule">
              <span>02 · PARTNER</span>
              <p>Mock heuristic mode is the default. No API key, no network, no setup.</p>
            </div>
            <div className="start-rule">
              <span>03 · MEMORY</span>
              <p>Every refusal becomes a lesson in the notebook and changes the next decision.</p>
            </div>
          </div>
        </div>

        <div className="start-panel">
          <div className="spread">
            <div>
              <h2>Choose an experiment</h2>
              <p>Three short films. Three deliberate mistakes.</p>
            </div>
            <div className="brand-mark" aria-hidden="true" style={{ width: 34, height: 34 }}>
              <FlaskIcon style={{ width: 17, height: 17 }} />
            </div>
          </div>

          <div className="scenario-list">
            {SCENARIOS.map((scenario, index) => (
              <button
                key={scenario.id}
                type="button"
                className={`scenario-card ${selected === scenario.id ? 'selected' : ''}`}
                style={{ '--accent': scenario.accent } as CSSProperties}
                onClick={() => setSelected(scenario.id)}
                aria-pressed={selected === scenario.id}
              >
                <span className="scenario-index">{String(index + 1).padStart(2, '0')}</span>
                <span>
                  <span className="scenario-name">{scenario.title}</span>
                  <span className="scenario-desc">{scenario.subtitle}</span>
                </span>
                <span className="scenario-diff">{scenario.difficulty}</span>
              </button>
            ))}
          </div>

          <button
            type="button"
            className="primary-button start-cta"
            onClick={() => onEnter(selected)}
          >
            <PlayIcon />
            Enter the lab
          </button>

          <div className="start-foot">
            <span>Mock lab partner included · zero API setup</span>
            <button type="button" onClick={() => onEnter(selected)}>
              Skip briefing
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
