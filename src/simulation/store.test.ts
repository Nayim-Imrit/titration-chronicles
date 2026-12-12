import { beforeEach, describe, expect, it } from 'vitest';
import { useSimulation } from './store';

beforeEach(() => {
  useSimulation.getState().setEngine({ mode: 'mock', apiKey: '' });
  useSimulation.getState().loadScenario('acid-base-titration');
});

describe('simulation store', () => {
  it('starts each scenario in a clean idle state', () => {
    const state = useSimulation.getState();
    expect(state.runState).toBe('idle');
    expect(state.clock.step).toBe(0);
    expect(state.lessons).toHaveLength(0);
    expect(state.goal.met).toBe(false);
    expect(state.log[0].status).toBe('system');
  });

  it('refuses a student challenge and appends the lesson to the notebook', () => {
    useSimulation.getState().attemptChallenge();
    const state = useSimulation.getState();
    expect(state.refusal?.ruleId).toBe('CONTAM-01');
    expect(state.lessons).toHaveLength(1);
    expect(state.lessons[0].ruleId).toBe('CONTAM-01');
    expect(state.log[0].status).toBe('blocked');
    expect(state.lab.vessels.flask.acidMmol).toBe(5);
    expect(state.clock.step).toBe(1);
  });

  it('runs the mock experiment through training mistake, correction, and completion', async () => {
    const store = useSimulation.getState();
    for (let i = 0; i < 20; i += 1) {
      if (useSimulation.getState().runState === 'complete') break;
      await useSimulation.getState().runCycle();
    }
    const state = useSimulation.getState();
    expect(state.runState).toBe('complete');
    expect(state.goal.met).toBe(true);
    expect(state.lessons.some((lesson) => lesson.ruleId === 'PPE-01')).toBe(true);
    expect(state.lab.ppe).toEqual({ goggles: true, gloves: true });
    expect(state.lab.vessels.flask.ph).toBeCloseTo(7, 5);
    expect(state.pipMood).toBe('triumphant');
    expect(store.scenarioId).toBe('acid-base-titration');
  }, 10_000);

  it('switches scenarios and preserves the engine configuration', () => {
    useSimulation.getState().setEngine({ mode: 'live', model: 'test-model' });
    useSimulation.getState().loadScenario('exothermic-dilution');
    const state = useSimulation.getState();
    expect(state.scenarioId).toBe('exothermic-dilution');
    expect(state.engine.mode).toBe('live');
    expect(state.engine.model).toBe('test-model');
    expect(state.lab.vessels.waste_beaker.acidMmol).toBe(288);
  });
});
