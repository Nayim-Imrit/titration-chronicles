import { SCENARIOS } from '../simulation/scenarios';
import { useSimulation } from '../simulation/store';
import { formatClock } from '../simulation/memory';
import {
  FlaskIcon,
  PauseIcon,
  PlayIcon,
  RestartIcon,
  SettingsIcon,
  SoundIcon,
  StepIcon,
} from './icons';
import { engineLabel } from './format';

interface TopBarProps {
  soundOn: boolean;
  onToggleSound: () => void;
  onOpenSettings: () => void;
}

export function TopBar({ soundOn, onToggleSound, onOpenSettings }: TopBarProps) {
  const scenarioId = useSimulation((state) => state.scenarioId);
  const clock = useSimulation((state) => state.clock);
  const runState = useSimulation((state) => state.runState);
  const speed = useSimulation((state) => state.speed);
  const busy = useSimulation((state) => state.busy);
  const engine = useSimulation((state) => state.engine);
  const toggleRun = useSimulation((state) => state.toggleRun);
  const stepOnce = useSimulation((state) => state.stepOnce);
  const setSpeed = useSimulation((state) => state.setSpeed);
  const restart = useSimulation((state) => state.restart);
  const loadScenario = useSimulation((state) => state.loadScenario);

  const running = runState === 'running';
  const complete = runState === 'complete';

  return (
    <header className="topbar">
      <div className="brand">
        <div className="brand-mark" aria-hidden="true">
          <FlaskIcon />
        </div>
        <div>
          <p className="brand-title">The Titration Chronicles</p>
          <p className="brand-sub">A cinematic lab · Pip &amp; the rule engine</p>
        </div>
      </div>

      <div className="topbar-center" role="group" aria-label="Simulation controls">
        <button
          type="button"
          className="icon-button"
          onClick={toggleRun}
          disabled={complete || busy}
          aria-label={running ? 'Pause experiment' : 'Run experiment'}
          title={running ? 'Pause' : 'Run'}
        >
          {running ? <PauseIcon /> : <PlayIcon />}
        </button>
        <button
          type="button"
          className="icon-button"
          onClick={() => void stepOnce()}
          disabled={complete || busy}
          aria-label="Take one decision step"
          title="One decision"
        >
          <StepIcon />
        </button>
        <div className="segmented" aria-label="Playback speed">
          {[1, 3].map((value) => (
            <button
              key={value}
              type="button"
              className={speed === value ? 'active' : ''}
              onClick={() => setSpeed(value as 1 | 3)}
              aria-pressed={speed === value}
            >
              {value}×
            </button>
          ))}
        </div>
        <div className="clock" aria-live="off">
          <span className="clock-time">{formatClock(clock.minute)}</span>
          <span className="clock-label">Lab clock</span>
        </div>
      </div>

      <div className="topbar-right">
        <label className="sr-only" htmlFor="scenario-switch">Experiment</label>
        <select
          id="scenario-switch"
          className="ghost-button"
          value={scenarioId}
          onChange={(event) => loadScenario(event.target.value)}
          style={{ maxWidth: 160 }}
        >
          {SCENARIOS.map((scenario) => (
            <option key={scenario.id} value={scenario.id}>{scenario.title}</option>
          ))}
        </select>
        <button
          type="button"
          className="icon-button"
          onClick={restart}
          aria-label="Restart the current experiment"
          title="Restart"
        >
          <RestartIcon />
        </button>
        <button
          type="button"
          className="engine-badge"
          onClick={onOpenSettings}
          aria-label={`Decision engine: ${engineLabel(engine)}. Open settings.`}
          title="Decision engine settings"
        >
          <span className={`dot ${engine.mode === 'live' ? 'live' : ''}`} aria-hidden="true" />
          <span>{engine.mode === 'live' ? 'Live' : 'Mock'}</span>
        </button>
        <button
          type="button"
          className={`icon-button ${soundOn ? '' : 'active'}`}
          onClick={onToggleSound}
          aria-pressed={!soundOn}
          aria-label={soundOn ? 'Mute warning chimes' : 'Enable warning chimes'}
          title={soundOn ? 'Sound on' : 'Sound off'}
        >
          <SoundIcon muted={!soundOn} />
        </button>
        <button
          type="button"
          className="icon-button"
          onClick={onOpenSettings}
          aria-label="Open engine settings"
          title="Engine settings"
        >
          <SettingsIcon />
        </button>
      </div>
    </header>
  );
}
