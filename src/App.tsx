import { useEffect, useState } from 'react';
import { LabScene } from './scene/LabScene';
import { useSimulation } from './simulation/store';
import { useSimulationDriver } from './simulation/useSimulationDriver';
import { BriefingPanel } from './ui/BriefingPanel';
import { CompletionDialog } from './ui/CompletionDialog';
import { ControlDeck } from './ui/ControlDeck';
import { NotebookPanel } from './ui/NotebookPanel';
import { NoticeToast } from './ui/NoticeToast';
import { RefusalOverlay } from './ui/RefusalOverlay';
import { SettingsDialog } from './ui/SettingsDialog';
import { StartScreen } from './ui/StartScreen';
import { TopBar } from './ui/TopBar';
import { playCompleteChime, playWarningChime } from './ui/audio';

export default function App() {
  useSimulationDriver();

  const runState = useSimulation((state) => state.runState);
  const refusal = useSimulation((state) => state.refusal);
  const loadScenario = useSimulation((state) => state.loadScenario);
  const start = useSimulation((state) => state.start);

  const [intro, setIntro] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [soundOn, setSoundOn] = useState(true);
  const [completionDismissed, setCompletionDismissed] = useState(false);

  useEffect(() => {
    if (runState === 'complete') {
      if (soundOn) playCompleteChime();
    } else {
      setCompletionDismissed(false);
    }
    // The completion chime should fire once per transition, not on mute changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runState]);

  useEffect(() => {
    if (refusal && soundOn) playWarningChime();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refusal?.nonce]);

  const enterLab = (scenarioId: string) => {
    loadScenario(scenarioId);
    setIntro(false);
    setCompletionDismissed(false);
    start();
  };

  return (
    <main className="app-shell">
      <div className="stage">
        <div className="scene-layer" aria-hidden="true">
          <LabScene />
        </div>

        <div className="hud">
          <TopBar
            soundOn={soundOn}
            onToggleSound={() => setSoundOn((value) => !value)}
            onOpenSettings={() => setSettingsOpen(true)}
          />
          <BriefingPanel />
          <NotebookPanel />
          <ControlDeck />
        </div>

        <NoticeToast />
        <RefusalOverlay />
        {refusal && <div key={`flash-${refusal.nonce}`} className="amber-flash" aria-hidden="true" />}

        {intro && <StartScreen onEnter={enterLab} />}
        {!intro && runState === 'complete' && !completionDismissed && (
          <CompletionDialog onClose={() => setCompletionDismissed(true)} />
        )}
        {settingsOpen && <SettingsDialog onClose={() => setSettingsOpen(false)} />}

        <div className="sr-only" aria-live="polite">
          {runState === 'complete' ? 'Experiment complete.' : ''}
          {refusal ? `Action refused by rule ${refusal.ruleId}. ${refusal.lesson}` : ''}
        </div>
      </div>
    </main>
  );
}
