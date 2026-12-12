import { useState } from 'react';
import { useSimulation } from '../simulation/store';
import { buildLabReport, downloadLabReport, reportFilename } from '../report/labReport';
import { DownloadIcon } from './icons';
import { engineLabel } from './format';

type Tab = 'notebook' | 'lessons';

export function NotebookPanel() {
  const [tab, setTab] = useState<Tab>('notebook');
  const scenario = useSimulation((state) => state.scenario);
  const lab = useSimulation((state) => state.lab);
  const goal = useSimulation((state) => state.goal);
  const log = useSimulation((state) => state.log);
  const lessons = useSimulation((state) => state.lessons);
  const engine = useSimulation((state) => state.engine);
  const clock = useSimulation((state) => state.clock);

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

  return (
    <aside className="panel notebook-panel" aria-label="Lab notebook">
      <div className="spread">
        <div>
          <p className="eyebrow" style={{ marginBottom: 3 }}>The record</p>
          <h2 className="serif" style={{ margin: 0, fontSize: 22 }}>Lab notebook</h2>
        </div>
        <span className="chip accent">{clock.step} decisions</span>
      </div>

      <div className="tabs" role="tablist" aria-label="Notebook view">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'notebook'}
          className={`tab ${tab === 'notebook' ? 'active' : ''}`}
          onClick={() => setTab('notebook')}
        >
          Actions
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'lessons'}
          className={`tab ${tab === 'lessons' ? 'active' : ''}`}
          onClick={() => setTab('lessons')}
        >
          Lessons · {lessons.length}
        </button>
      </div>

      {tab === 'notebook' ? (
        <ul className="log-list" aria-live="polite">
          {log.map((entry) => (
            <li key={entry.id} className={`log-item ${entry.status}`}>
              <span className="log-time">{entry.time}</span>
              <span className="log-dot" aria-hidden="true" />
              <div>
                <p className="log-action">{entry.action}</p>
                <p className="log-result">{entry.result}</p>
                {entry.ruleId && (
                  <span className="log-rule">{entry.ruleId} · {entry.ruleTitle}</span>
                )}
              </div>
            </li>
          ))}
          {log.length === 0 && <li className="empty-state">The page is blank. Pip is waiting.</li>}
        </ul>
      ) : (
        <ul className="lesson-list" aria-live="polite">
          {lessons.map((lesson) => (
            <li key={lesson.id} className="lesson-card">
              <h4>{lesson.title}</h4>
              <p>{lesson.lesson}</p>
              <div className="lesson-meta">
                <span>{lesson.ruleId} · {lesson.category}</span>
                <span>{lesson.at}</span>
              </div>
            </li>
          ))}
          {lessons.length === 0 && (
            <li className="empty-state">
              No safety lessons yet. Pip is still inside the rails.
            </li>
          )}
        </ul>
      )}

      <div className="panel-footer">
        <div>
          <div className="tiny muted">Final report</div>
          <div className="tiny" style={{ color: goal.met ? 'var(--ok)' : 'var(--ink-soft)' }}>
            {goal.met ? 'Complete · ready to export' : `${Math.round(goal.progress * 100)}% complete`}
          </div>
        </div>
        <button type="button" className="ghost-button" onClick={download}>
          <DownloadIcon />
          Export .md
        </button>
      </div>
    </aside>
  );
}
