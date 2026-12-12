import { RULEBOOK } from '../rules/rulebook';
import { useSimulation } from '../simulation/store';
import { SparkIcon } from './icons';

export function BriefingPanel() {
  const scenario = useSimulation((state) => state.scenario);
  const goal = useSimulation((state) => state.goal);
  const lastDecision = useSimulation((state) => state.lastDecision);
  const lastValidation = useSimulation((state) => state.lastValidation);
  const lessons = useSimulation((state) => state.lessons);
  const pipMood = useSimulation((state) => state.pipMood);
  const runState = useSimulation((state) => state.runState);
  const step = useSimulation((state) => state.clock.step);

  const checks = lastValidation?.evaluations.length ?? 0;
  const blocks = lastValidation?.violations.length ?? 0;

  return (
    <aside className="panel briefing-panel" aria-label="Experiment briefing">
      <div className="scenario-kicker">
        <span className="eyebrow" style={{ margin: 0 }}>Experiment {scenario.difficulty}</span>
        <span className="difficulty">{scenario.difficulty}</span>
      </div>
      <h1 className="scenario-title">{scenario.title}</h1>
      <p className="scenario-subtitle">{scenario.subtitle}</p>

      <div className="objective">{scenario.goal}</div>

      <div className="spread tiny">
        <span className="muted">Objective progress</span>
        <strong style={{ fontFamily: 'var(--mono)', fontWeight: 500 }}>
          {Math.round(goal.progress * 100)}%
        </strong>
      </div>
      <div className="progress-track" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(goal.progress * 100)}>
        <div className="progress-fill" style={{ width: `${Math.max(2, goal.progress * 100)}%` }} />
      </div>

      <ul className="criteria">
        {goal.criteria.map((criterion) => (
          <li key={criterion.label} className={criterion.met ? 'met' : ''}>
            <span className="criterion-mark" aria-hidden="true">{criterion.met ? '✓' : ''}</span>
            <span>
              <strong style={{ color: 'inherit', fontWeight: 650 }}>{criterion.label}</strong>
              <br />
              <span className="tiny">{criterion.value}</span>
            </span>
          </li>
        ))}
      </ul>

      <p className="section-label">Method</p>
      <ol className="instruction-list">
        {scenario.instructions.map((instruction) => (
          <li key={instruction}>{instruction}</li>
        ))}
      </ol>

      <p className="section-label">Pip&apos;s last thought</p>
      <div className="thought-card">
        <div className="thought-head">
          <SparkIcon style={{ width: 12, height: 12 }} />
          <span>{runState === 'complete' ? 'Shift complete' : `Pip · ${pipMood}`}</span>
        </div>
        {lastDecision ? (
          <>
            <p className="thought-text">&ldquo;{lastDecision.intent.thought}&rdquo;</p>
            <div className="thought-action">
              <span className="chip accent">{lastDecision.intent.action.replaceAll('_', ' ')}</span>
              <span className={`chip ${lastValidation?.valid === false ? 'blocked' : lastValidation ? 'ok' : ''}`}>
                {lastValidation ? lastValidation.status : 'unchecked'}
              </span>
              <span className="chip">{lastDecision.source}</span>
            </div>
          </>
        ) : (
          <p className="thought-text">
            &ldquo;The bench is set. Goggles first, questions second.&rdquo;
          </p>
        )}
      </div>

      <div className="rule-strip">
        <div className="rule-line">
          <span>Rule checks online</span>
          <strong>{RULEBOOK.length} deterministic</strong>
        </div>
        <div className="rule-line">
          <span>Last pass</span>
          <strong>{checks > 0 ? `${checks} checked · ${blocks} blocked` : 'No action yet'}</strong>
        </div>
        {lastValidation?.primary && (
          <div className="rule-line">
            <span>Primary refusal</span>
            <strong style={{ color: 'var(--danger)' }}>{lastValidation.primary.id}</strong>
          </div>
        )}
        <div className="rule-line">
          <span>Safety lessons</span>
          <strong>{lessons.length === 0 ? 'None yet' : `${lessons.length} logged`}</strong>
        </div>
      </div>

      {lessons.length === 0 && step === 0 && (
        <p className="tiny muted" style={{ marginTop: 12, lineHeight: 1.55 }}>
          Training tell: {scenario.trainingMistake}
        </p>
      )}
    </aside>
  );
}
