import { describe, expect, it } from 'vitest';
import { decideMock } from '../ai/mock';
import type { DecisionContext } from '../ai/types';
import { buildDecisionContext } from './context';
import { executeIntent } from './execute';
import {
  SCENARIOS,
  getScenario,
  type ScenarioDefinition,
} from './scenarios';
import {
  createLesson,
  createLogEntry,
  initialClock,
} from './memory';
import type { LessonRecord, LogEntry } from './types';

function runScenario(scenario: ScenarioDefinition): {
  lab: ReturnType<ScenarioDefinition['initialLab']>;
  lessons: LessonRecord[];
  refusals: number;
  cycles: number;
} {
  let lab = scenario.initialLab();
  let clock = initialClock();
  const log: LogEntry[] = [
    createLogEntry(clock, 'system', scenario.title, scenario.lede),
  ];
  let lessons: LessonRecord[] = [];
  let refusals = 0;
  let cycles = 0;

  for (; cycles < 80; cycles += 1) {
    let attempts = 0;
    let retry: DecisionContext['retry'] = null;

    for (;;) {
      const context = buildDecisionContext({
        lab,
        scenario,
        clock,
        log,
        lessons,
        retry,
        studentNote: '',
        mood: 'focused',
      });
      const decision = decideMock(context);
      expect(decision.source).toBe('mock');
      const result = executeIntent(lab, decision.intent);

      if (result.ok) {
        const entry = createLogEntry(clock, 'safe', decision.intent.action, result.summary);
        log.unshift(entry);
        lab = result.lab;
        clock = {
          minute: clock.minute + 5,
          step: clock.step + 1,
        };
        retry = null;
        break;
      }

      const violation = result.validation.primary;
      expect(violation).not.toBeNull();
      if (!violation) throw new Error('Blocked action had no primary violation.');
      const lesson = createLesson(
        violation.id,
        violation.title,
        violation.category,
        violation.lesson,
        clock,
      );
      const entry = createLogEntry(
        clock,
        'blocked',
        decision.intent.action,
        violation.detail,
        { ruleId: violation.id, ruleTitle: violation.title, lesson: violation.lesson },
      );
      lessons = [lesson, ...lessons];
      log.unshift(entry);
      clock = { ...clock, minute: clock.minute + 1 };
      refusals += 1;
      attempts += 1;
      if (attempts > 2) throw new Error(`${scenario.id} could not correct after two retries.`);
      retry = {
        attempt: attempts,
        blockedRule: violation.id,
        blockedTitle: violation.title,
        lesson: violation.lesson,
      };
    }

    if (scenario.evaluateGoal(lab).met) {
      return { lab, lessons, refusals, cycles };
    }
  }

  throw new Error(`${scenario.id} did not reach its goal in 80 decisions.`);
}

describe('scenario definitions', () => {
  it('exposes three distinct, unfinished experiments', () => {
    expect(SCENARIOS).toHaveLength(3);
    for (const scenario of SCENARIOS) {
      const lab = scenario.initialLab();
      const goal = scenario.evaluateGoal(lab);
      expect(goal.met).toBe(false);
      expect(goal.criteria.length).toBeGreaterThanOrEqual(3);
      expect(goal.progress).toBeLessThan(1);
      expect(scenario.instructions.length).toBeGreaterThan(2);
      expect(scenario.challenge.intent.action).toBeTruthy();
    }
  });

  it('starts the titration with acid but no protection', () => {
    const lab = getScenario('acid-base-titration').initialLab();
    expect(lab.vessels.flask.acidMmol).toBe(5);
    expect(lab.ppe.goggles).toBe(false);
    expect(lab.burette.volumeMl).toBe(50);
  });

  it('starts the dilution with a concentrated acid waste beaker under the hood', () => {
    const lab = getScenario('exothermic-dilution').initialLab();
    expect(lab.vessels.waste_beaker.acidMmol).toBe(288);
    expect(lab.vessels.waste_beaker.location).toBe('hood');
    expect(lab.vessels.beaker.location).toBe('hood');
  });
});

describe('mock run-through', () => {
  it('completes the acid-base titration after learning the PPE lesson', () => {
    const scenario = getScenario('acid-base-titration');
    const run = runScenario(scenario);
    const flask = run.lab.vessels.flask;
    expect(run.lab.ppe).toEqual({ goggles: true, gloves: true });
    expect(flask.ph).toBeCloseTo(7, 5);
    expect(Math.abs(flask.acidMmol - flask.baseMmol)).toBeLessThan(1e-6);
    expect(flask.indicator).toBe('phenolphthalein');
    expect(run.lessons.some((lesson) => lesson.ruleId === 'PPE-01')).toBe(true);
    expect(run.refusals).toBeGreaterThanOrEqual(1);
  });

  it('completes the carbonate gas experiment after learning the contamination lesson', () => {
    const scenario = getScenario('carbonate-gas');
    const run = runScenario(scenario);
    const flask = run.lab.vessels.flask;
    expect(flask.co2Mmol).toBeGreaterThanOrEqual(12);
    expect(flask.carbonateMmol).toBeGreaterThanOrEqual(2);
    expect(flask.ph).toBeCloseTo(7, 5);
    expect(run.lessons.some((lesson) => lesson.ruleId === 'CONTAM-01')).toBe(true);
  });

  it('completes the exothermic dilution after learning the hood lesson', () => {
    const scenario = getScenario('exothermic-dilution');
    const run = runScenario(scenario);
    const beaker = run.lab.vessels.beaker;
    expect(run.lab.hoodFanOn).toBe(true);
    expect(beaker.additions.water).toBeGreaterThanOrEqual(90);
    expect(beaker.additions.h2so4_18m).toBeCloseTo(3, 5);
    expect(beaker.temperatureC).toBeLessThanOrEqual(60);
    expect(beaker.acidMmol / beaker.volumeMl).toBeCloseTo(1.102, 2);
    expect(run.lessons.some((lesson) => lesson.ruleId === 'HOOD-01')).toBe(true);
  }, 10_000);
});
