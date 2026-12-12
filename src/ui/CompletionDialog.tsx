import { SCENARIOS } from '../simulation/scenarios';
import { useSimulation } from '../simulation/store';
import { buildLabReport, downloadLabReport, reportFilename } from '../report/labReport';
import { formatClock } from '../simulation/memory';
import { CheckIcon, DownloadIcon } from './icons';
import { engineLabel } from './format';

interface CompletionDialogProps {
  onClose: () => void;
}

export function CompletionDialog({ onClose }: CompletionDialogProps) {
  const scenario = useSimulation((state) => state.scenario);
  const lab = useSimulation((state) => state.lab);
  const goal = useSimulation((state) => state.goal);
  const log = useSimulation((state) => state.log);
  const lessons = useSimulation((state) => state.lessons);
  const clock = useSimulation((state) => state.clock);
  const engine = useSimulation((state) => state.engine);
  const restart = useSimulation((state) => state.restart);
  const start = useSimulation((state) => state.start);
  const loadScenario = useSimulation((state) => state.loadScenario);

  const index = SCENARIOS.findIndex((item) => item.id === scenario.id);
  const next = SCENARIOS[(index + 1) % SCENARIOS.length];
  const flask = Object.values(lab.vessels).find((vessel) => vessel.id === 'flask') ?? lab.vessels[lab.activeVesselId];

  const download = () => {
    const report = buildLabReport({
      scenario,
      lab,
      goal,
      log,
      lessons,
      engineLabel: engineLabel(engine),
    });
    downloadLabReport(reportFilename(scenario.id), report);
  };

  const replay = () => {
    restart();
    start();
    onClose();
  };

  const goNext = () => {
    loadScenario(next.id);
    start();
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
      <div className="dialog" role="dialog" aria-modal="true" aria-labelledby="complete-title">
        <div className="complete-hero">
          <div className="complete-mark" aria-hidden="true"><CheckIcon /></div>
          <div>
            <p className="eyebrow" style={{ marginBottom: 3 }}>Objective met</p>
            <h2 id="complete-title" style={{ fontSize: 34 }}>{scenario.title}</h2>
            <p className="lede" style={{ margin: '4px 0 0' }}>{goal.text}</p>
          </div>
        </div>

        <div className="complete-stats">
          <div className="stat">
            <span>Lab clock</span>
            <strong>{formatClock(clock.minute)}</strong>
          </div>
          <div className="stat">
            <span>Decisions</span>
            <strong>{clock.step}</strong>
          </div>
          <div className="stat">
            <span>Lessons</span>
            <strong>{lessons.length}</strong>
          </div>
        </div>

        <ul className="criteria" style={{ marginTop: 0 }}>
          {goal.criteria.map((criterion) => (
            <li key={criterion.label} className={criterion.met ? 'met' : ''}>
              <span className="criterion-mark" aria-hidden="true">{criterion.met ? '✓' : ''}</span>
              <span><strong style={{ color: 'inherit' }}>{criterion.label}</strong> — {criterion.value}</span>
            </li>
          ))}
        </ul>

        {flask && (
          <p className="tiny muted" style={{ marginTop: 12 }}>
            Final vessel: {flask.name} · pH {flask.ph.toFixed(2)} · {flask.volumeMl.toFixed(1)} mL ·
            {' '}{flask.appearanceLabel} · {flask.temperatureC.toFixed(1)} °C
          </p>
        )}

        <hr />
        <p className="tiny muted" style={{ marginTop: 0 }}>
          The notebook contains every action, refusal, and correction. Export it as a Markdown lab report.
        </p>

        <div className="dialog-actions" style={{ flexWrap: 'wrap' }}>
          <button type="button" className="ghost-button" onClick={onClose}>Stay in lab</button>
          <span style={{ flex: 1 }} />
          <button type="button" className="ghost-button" onClick={download}>
            <DownloadIcon />
            Report .md
          </button>
          <button type="button" className="ghost-button" onClick={replay}>Replay</button>
          <button type="button" className="primary-button" onClick={goNext}>
            Next · {next.title}
          </button>
        </div>
      </div>
    </div>
  );
}
