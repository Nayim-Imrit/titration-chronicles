import { describe, expect, it, vi } from 'vitest';
import { buildMessages, parseDecisionContent, serializeContext } from './prompt';
import { decideMock } from './mock';
import { chatCompletionsUrl, decideWithLlm } from './live';
import { decideNextAction } from './index';
import type { DecisionContext, VesselSnapshot } from './types';

function vesselSnapshot(overrides: Partial<VesselSnapshot> = {}): VesselSnapshot {
  return {
    id: 'flask',
    name: 'Erlenmeyer flask',
    location: 'bench',
    capacityMl: 250,
    volumeMl: 50,
    acidMmol: 5,
    baseMmol: 0,
    acidMolarity: 0.1,
    baseMolarity: 0,
    ph: 1,
    temperatureC: 22,
    indicator: 'phenolphthalein',
    color: '#e9d5ff',
    appearance: 'clear',
    carbonateMmol: 0,
    co2Mmol: 0,
    sealed: false,
    stirring: false,
    heatLevel: 0,
    precipitate: null,
    gas: null,
    ingredients: ['water', 'hcl_0_1m', 'phenolphthalein'],
    additions: { water: 50, hcl_0_1m: 50, phenolphthalein: 0.2 },
    ...overrides,
  };
}

function makeContext(overrides: Partial<DecisionContext> = {}): DecisionContext {
  return {
    scenario: {
      id: 'acid-base-titration',
      title: 'The First Pink',
      difficulty: 'Intro',
      goal: 'Neutralise the acid',
      instructions: [],
      successCriteria: [],
    },
    clock: {
      minute: 0,
      label: '08:00',
      step: 0,
      minutesUntilNextDecision: 5,
    },
    pip: {
      station: 'bench',
      stationLabel: 'Main bench',
      goggles: true,
      gloves: true,
      heldItem: null,
      mood: 'focused',
    },
    apparatus: {
      hoodFanOn: false,
      burnerLevel: 0,
      stirrerOn: false,
      burette: {
        volumeMl: 50,
        capacityMl: 50,
        label: '0.100 M NaOH',
        reagentId: 'naoh_0_1m',
        molarity: 0.1,
      },
    },
    vessels: [vesselSnapshot()],
    activeVesselId: 'flask',
    notebook: { recentSteps: [], lessons: [] },
    availableReagents: [],
    availableActions: [],
    retry: null,
    ...overrides,
  };
}

describe('prompt', () => {
  it('serialises the lab context and includes the action contract', () => {
    const context = makeContext();
    const messages = buildMessages(context);
    expect(messages[0].content).toContain('return ONLY one valid JSON object');
    expect(messages[0].content).toContain('TITRATE_DROP');
    expect(messages[0].content).toContain('REACT-01');
    const serialised = serializeContext(context);
    expect(serialised).toContain('"scenario"');
    expect(serialised).toContain('"burette"');
    expect(messages[1].content).toContain('flask');
  });

  it('explains a retry with the blocked lesson', () => {
    const context = makeContext({
      retry: {
        attempt: 1,
        blockedRule: 'PPE-01',
        blockedTitle: 'Wear splash goggles',
        lesson: 'Goggles are non-negotiable.',
      },
    });
    const messages = buildMessages(context);
    expect(messages[1].content).toContain('RETRY 1/2');
    expect(messages[1].content).toContain('Goggles are non-negotiable.');
  });
});

describe('parseDecisionContent', () => {
  it('accepts a plain JSON object', () => {
    const intent = parseDecisionContent(JSON.stringify({
      thought: 'One careful drop.',
      action: 'TITRATE_DROP',
      target: 'flask',
      amount_ml: 0.5,
    }));
    expect(intent.action).toBe('TITRATE_DROP');
    expect(intent.amount_ml).toBe(0.5);
    expect(intent.target).toBe('flask');
  });

  it('accepts fenced JSON and coerces optional fields', () => {
    const intent = parseDecisionContent([
      '```json',
      JSON.stringify({
        thought: 'Reagent time.',
        action: 'POUR_REAGENT',
        target: 'water',
        amount_ml: '20',
        reagent: 'water',
        vessel: 'beaker',
      }),
      '```',
    ].join('\n'));
    expect(intent.amount_ml).toBe(20);
    expect(intent.reagent).toBe('water');
    expect(intent.vessel).toBe('beaker');
  });

  it('clamps a heating level and ignores an unknown reagent', () => {
    const intent = parseDecisionContent(JSON.stringify({
      thought: 'Warm.',
      action: 'HEAT_VESSEL',
      target: 'flask',
      amount_ml: 0,
      level: 9,
      reagent: 'mystery_juice',
    }));
    expect(intent.level).toBe(3);
    expect(intent.reagent).toBeUndefined();
  });

  it('rejects an unknown action or missing target', () => {
    expect(() => parseDecisionContent('{"action":"FLY","target":"moon"}')).toThrow(/not recognised/);
    expect(() => parseDecisionContent('{"action":"STIR","target":""}')).toThrow(/non-empty target/);
    expect(() => parseDecisionContent('not json')).toThrow(/JSON object/);
  });
});

describe('mock policy', () => {
  it('makes one deliberate training mistake before correcting it', () => {
    const context = makeContext({
      pip: { ...makeContext().pip, goggles: false, gloves: false },
    });
    const demo = decideMock(context);
    expect(demo.intent.action).toBe('TITRATE_DROP');
    expect(demo.intent.amount_ml).toBe(0.5);

    const corrected = decideMock({
      ...context,
      clock: { ...context.clock, step: 1 },
      notebook: {
        recentSteps: [{
          step: 0,
          time: '08:00',
          action: 'Titrate drop',
          result: 'BLOCKED by PPE-01',
        }],
        lessons: [{
          ruleId: 'PPE-01',
          title: 'Wear splash goggles when handling liquids',
          category: 'PPE',
          lesson: 'Goggles are non-negotiable.',
          at: '08:00',
        }],
      },
    });
    expect(corrected.intent.action).toBe('EQUIP_PPE');
    expect(corrected.intent.ppe).toBe('both');
    expect(corrected.source).toBe('mock');
  });

  it('delivers 5 mL steps during the titration', () => {
    const context = makeContext({ clock: { ...makeContext().clock, step: 1 } });
    const decision = decideMock(context);
    expect(decision.intent.action).toBe('TITRATE_DROP');
    expect(decision.intent.target).toBe('flask');
    expect(decision.intent.amount_ml).toBe(5);
  });

  it('uses the exact remaining amount on the final delivery', () => {
    const context = makeContext({
      clock: { ...makeContext().clock, step: 1 },
      vessels: [vesselSnapshot({ acidMmol: 0.4, volumeMl: 54 })],
    });
    const decision = decideMock(context);
    expect(decision.intent.amount_ml).toBeCloseTo(4, 6);
  });

  it('adds carbonate to the gas scenario', () => {
    const context = makeContext({
      clock: { ...makeContext().clock, step: 1 },
      scenario: { ...makeContext().scenario, id: 'carbonate-gas' },
      vessels: [vesselSnapshot({
        id: 'flask',
        indicator: 'universal',
        acidMmol: 8,
        volumeMl: 40.5,
        additions: { water: 40, hcl_1m: 40, universal: 0.5 },
      })],
    });
    const decision = decideMock(context);
    expect(decision.intent.action).toBe('POUR_REAGENT');
    expect(decision.intent.reagent).toBe('caco3');
    expect(decision.intent.amount_ml).toBe(1.6);
  });

  it('moves to the hood and starts the fan for the dilution scenario', () => {
    const bench = makeContext({
      clock: { ...makeContext().clock, step: 1 },
      scenario: { ...makeContext().scenario, id: 'exothermic-dilution' },
      vessels: [vesselSnapshot({ id: 'beaker', name: 'Beaker', location: 'hood', volumeMl: 0, acidMmol: 0, additions: {} })],
      activeVesselId: 'beaker',
    });
    expect(decideMock(bench).intent.action).toBe('MOVE_TO');
    const atHood = makeContext({
      clock: { ...makeContext().clock, step: 1 },
      scenario: { ...makeContext().scenario, id: 'exothermic-dilution' },
      pip: { ...makeContext().pip, station: 'fume_hood' },
      vessels: [vesselSnapshot({ id: 'beaker', name: 'Beaker', location: 'hood', volumeMl: 0, acidMmol: 0, additions: {} })],
      activeVesselId: 'beaker',
    });
    expect(decideMock(atHood).intent.action).toBe('TOGGLE_FUME_HOOD');
    const fanOn = makeContext({
      clock: { ...makeContext().clock, step: 1 },
      scenario: { ...makeContext().scenario, id: 'exothermic-dilution' },
      pip: { ...makeContext().pip, station: 'fume_hood' },
      apparatus: { ...makeContext().apparatus, hoodFanOn: true },
      vessels: [vesselSnapshot({ id: 'beaker', name: 'Beaker', location: 'hood', volumeMl: 0, acidMmol: 0, additions: {} })],
      activeVesselId: 'beaker',
    });
    const pour = decideMock(fanOn);
    expect(pour.intent.action).toBe('POUR_REAGENT');
    expect(pour.intent.reagent).toBe('water');
  });

  it('references a logged lesson in the next thought', () => {
    const context = makeContext({
      pip: { ...makeContext().pip, goggles: false },
      notebook: {
        recentSteps: [],
        lessons: [{
          ruleId: 'PPE-01',
          title: 'Wear splash goggles',
          category: 'PPE',
          lesson: 'Goggles are non-negotiable.',
          at: '08:00',
        }],
      },
    });
    const decision = decideMock(context);
    expect(decision.intent.action).toBe('EQUIP_PPE');
    expect(decision.intent.thought).toContain('Lesson logged');
  });
});

describe('live adapter fallback', () => {
  it('normalises OpenAI-compatible endpoints', () => {
    expect(chatCompletionsUrl('https://api.openai.com/v1')).toBe('https://api.openai.com/v1/chat/completions');
    expect(chatCompletionsUrl('http://localhost:11434/v1/')).toBe('http://localhost:11434/v1/chat/completions');
    expect(chatCompletionsUrl('https://example.test/chat/completions')).toBe('https://example.test/chat/completions');
  });

  it('falls back to the deterministic mock when the live call fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    try {
      const decision = await decideNextAction(makeContext(), {
        mode: 'live',
        endpoint: 'https://example.test/v1',
        apiKey: '',
        model: 'test-model',
        temperature: 0.2,
        timeoutMs: 500,
      });
      expect(decision.source).toBe('mock');
      expect(decision.error).toContain('offline');
      expect(decision.intent.action).toBe('TITRATE_DROP');
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('surfaces a live HTTP error instead of a silent failure', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: false,
      status: 401,
      json: async () => ({ error: { message: 'missing key' } }),
    }));
    try {
      await expect(decideWithLlm(makeContext(), {
        mode: 'live',
        endpoint: 'https://example.test/v1',
        apiKey: '',
        model: 'test-model',
        temperature: 0.2,
        timeoutMs: 500,
      })).rejects.toThrow(/401/);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
