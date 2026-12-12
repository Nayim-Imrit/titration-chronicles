import { useEffect } from 'react';
import { useSimulation } from './store';

const BASE_DELAY_MS = 4500;

export function useSimulationDriver(): void {
  const running = useSimulation((state) => state.runState === 'running');
  const speed = useSimulation((state) => state.speed);

  useEffect(() => {
    if (!running) return undefined;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const tick = async (): Promise<void> => {
      if (cancelled) return;
      await useSimulation.getState().runCycle();
      if (cancelled) return;
      const state = useSimulation.getState();
      if (state.runState === 'running' && !state.busy) {
        timer = setTimeout(tick, speed === 3 ? 1600 : BASE_DELAY_MS);
      }
    };

    timer = setTimeout(tick, 350);
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [running, speed]);
}
