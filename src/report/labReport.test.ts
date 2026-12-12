import { describe, expect, it } from 'vitest';
import { getScenario } from '../simulation/scenarios';
import { createLesson, createLogEntry, initialClock } from '../simulation/memory';
import { buildLabReport } from './labReport';

describe('lab report', () => {
  it('renders objective, criteria, vessel table, notebook, and lessons', () => {
    const scenario = getScenario('acid-base-titration');
    const lab = scenario.initialLab();
    const clock = initialClock();
    const log = [
      createLogEntry(clock, 'system', scenario.title, scenario.lede),
      createLogEntry(clock, 'blocked', 'Titrate drop', 'Goggles are OFF.', {
        ruleId: 'PPE-01',
        ruleTitle: 'Wear splash goggles when handling liquids',
        lesson: 'Goggles are non-negotiable.',
      }),
      createLogEntry({ ...clock, minute: clock.minute + 1, step: 1 }, 'safe', 'Equip PPE', 'Goggles and gloves equipped.'),
    ];
    const lessons = [
      createLesson('PPE-01', 'Wear splash goggles when handling liquids', 'PPE', 'Goggles are non-negotiable.', clock),
    ];
    const goal = scenario.evaluateGoal(lab);
    const report = buildLabReport({
      scenario,
      lab,
      goal,
      log,
      lessons,
      engineLabel: 'Mock / heuristic',
    });

    expect(report).toContain('# Lab report · The First Pink');
    expect(report).toContain('## Objective');
    expect(report).toContain('## Success criteria');
    expect(report).toContain('## Final vessel state');
    expect(report).toContain('Erlenmeyer flask');
    expect(report).toContain('## Notebook');
    expect(report).toContain('PPE-01');
    expect(report).toContain('Goggles are non-negotiable.');
    expect(report).toContain('**Decision engine:** Mock / heuristic');
    expect(report).toContain('The objective was not completed');
  });

  it('marks a completed goal in the conclusion', () => {
    const scenario = getScenario('acid-base-titration');
    const lab = scenario.initialLab();
    const flask = lab.vessels.flask;
    lab.vessels.flask = {
      ...flask,
      volumeMl: 100,
      acidMmol: 5,
      baseMmol: 5,
    };
    const goal = {
      ...scenario.evaluateGoal(lab),
      met: true,
      criteria: scenario.evaluateGoal(lab).criteria.map((criterion) => ({ ...criterion, met: true })),
    };
    const report = buildLabReport({
      scenario,
      lab,
      goal,
      log: [createLogEntry(initialClock(), 'system', 'Loaded', 'Ready.')],
      lessons: [],
      engineLabel: 'Mock / heuristic',
    });
    expect(report).toContain('**Status:** COMPLETE');
    expect(report).toContain('The objective was met.');
    expect(report).toContain('No safety lessons were required');
  });
});
