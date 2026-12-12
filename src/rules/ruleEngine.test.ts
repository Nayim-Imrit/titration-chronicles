import { describe, expect, it } from 'vitest';
import { createBurette, createVessel } from '../chemistry/engine';
import type { LabState } from '../chemistry/types';
import type { Intent } from '../ai/types';
import { validateIntent } from './ruleEngine';

function makeLab(overrides: Partial<LabState> = {}): LabState {
  const flask = createVessel({
    id: 'flask',
    name: 'Erlenmeyer flask',
    volumeMl: 50,
    acidMmol: 5,
    indicator: 'phenolphthalein',
    location: 'bench',
  });
  const beaker = createVessel({
    id: 'beaker',
    name: 'Transfer beaker',
    capacityMl: 250,
    volumeMl: 0,
    location: 'bench',
  });
  const waste = createVessel({
    id: 'waste_beaker',
    name: 'Hood waste beaker',
    capacityMl: 250,
    volumeMl: 0,
    location: 'hood',
  });
  return {
    ppe: { goggles: true, gloves: true },
    pipStation: 'bench',
    hoodFanOn: false,
    vessels: { flask, beaker, waste_beaker: waste },
    activeVesselId: 'flask',
    burette: createBurette('naoh_0_1m', 50),
    updatedAt: 0,
    ...overrides,
  };
}

function pour(reagent: Intent['reagent'], vessel: string, amount = 10): Intent {
  return {
    thought: 'Test pour.',
    action: 'POUR_REAGENT',
    target: reagent ?? 'water',
    amount_ml: amount,
    reagent,
    vessel,
  };
}

function ruleIds(lab: LabState, intent: Intent): string[] {
  return validateIntent(lab, intent).violations.map((violation) => violation.id);
}

describe('rule engine: PPE', () => {
  it('blocks a pour without goggles', () => {
    const lab = makeLab({ ppe: { goggles: false, gloves: true } });
    const result = validateIntent(lab, pour('water', 'beaker'));
    expect(result.status).toBe('BLOCKED');
    expect(ruleIds(lab, pour('water', 'beaker'))).toContain('PPE-01');
    expect(result.primary?.lesson).toContain('Goggles');
  });

  it('blocks concentrated corrosives without gloves', () => {
    const lab = makeLab({
      ppe: { goggles: true, gloves: false },
      pipStation: 'fume_hood',
      hoodFanOn: true,
      vessels: {
        ...makeLab().vessels,
        waste_beaker: createVessel({
          id: 'waste_beaker',
          name: 'Hood waste beaker',
          volumeMl: 0,
          location: 'hood',
        }),
      },
    });
    const result = validateIntent(lab, pour('hcl_12m', 'waste_beaker', 1));
    expect(result.violations.map((violation) => violation.id)).toContain('PPE-02');
  });

  it('allows a well-protected, safe pour', () => {
    const lab = makeLab();
    const result = validateIntent(lab, pour('water', 'beaker', 20));
    expect(result.valid).toBe(true);
    expect(result.status).toBe('VALID');
    expect(result.summary).toContain('SAFE / VALID');
  });
});

describe('rule engine: ventilation', () => {
  it('refuses concentrated HCl outside the hood', () => {
    const lab = makeLab();
    const result = validateIntent(lab, pour('hcl_12m', 'beaker', 1));
    expect(result.status).toBe('BLOCKED');
    expect(result.violations.map((violation) => violation.id)).toContain('HOOD-01');
    expect(result.primary?.category).toBe('FUME_HOOD');
  });

  it('refuses concentrated HCl with the fan off', () => {
    const lab = makeLab({ pipStation: 'fume_hood', hoodFanOn: false });
    const result = validateIntent(lab, pour('hcl_12m', 'waste_beaker', 1));
    expect(result.violations.map((violation) => violation.id)).toContain('HOOD-01');
  });

  it('refuses a hood reagent poured into a bench vessel', () => {
    const lab = makeLab({ pipStation: 'fume_hood', hoodFanOn: true });
    const result = validateIntent(lab, pour('h2so4_18m', 'beaker', 2));
    expect(result.violations.map((violation) => violation.id)).toContain('HOOD-01');
  });

  it('allows concentrated acid inside a running hood', () => {
    const lab = makeLab({ pipStation: 'fume_hood', hoodFanOn: true });
    const result = validateIntent(lab, pour('h2so4_18m', 'waste_beaker', 2));
    expect(result.valid).toBe(true);
  });
});

describe('rule engine: exothermic dilution', () => {
  it('blocks water poured into concentrated sulfuric acid', () => {
    const lab = makeLab();
    lab.vessels.waste_beaker = createVessel({
      id: 'waste_beaker',
      name: 'Hood waste beaker',
      capacityMl: 250,
      volumeMl: 8,
      acidMmol: 288,
      temperatureC: 22,
      location: 'hood',
    });
    const result = validateIntent(
      makeLab({
        pipStation: 'fume_hood',
        hoodFanOn: true,
        vessels: lab.vessels,
      }),
      pour('water', 'waste_beaker', 20),
    );
    expect(result.status).toBe('BLOCKED');
    expect(result.violations[0].id).toBe('REACT-01');
    expect(result.violations[0].lesson).toMatch(/add acid slowly to water/i);
    expect(result.violations[0].detail).toContain('acid');
  });

  it('permits adding water to dilute acid', () => {
    const lab = makeLab();
    const result = validateIntent(lab, pour('water', 'flask', 10));
    expect(result.valid).toBe(true);
  });
});

describe('rule engine: pressure', () => {
  it('blocks heating a sealed flask', () => {
    const lab = makeLab();
    lab.vessels.flask = { ...lab.vessels.flask, sealed: true };
    const result = validateIntent(lab, {
      thought: 'Warm it up.',
      action: 'HEAT_VESSEL',
      target: 'flask',
      amount_ml: 2,
      level: 2,
    });
    expect(result.violations.map((violation) => violation.id)).toContain('PRESSURE-01');
    expect(result.primary?.category).toBe('PRESSURE');
  });

  it('blocks adding liquid to a sealed vessel', () => {
    const lab = makeLab();
    lab.vessels.beaker = { ...lab.vessels.beaker, sealed: true };
    const result = validateIntent(lab, pour('water', 'beaker', 10));
    expect(result.violations.map((violation) => violation.id)).toContain('SEALED-01');
  });

  it('allows turning the burner off on a sealed vessel', () => {
    const lab = makeLab();
    lab.vessels.flask = { ...lab.vessels.flask, sealed: true };
    const result = validateIntent(lab, {
      thought: 'Off.',
      action: 'HEAT_VESSEL',
      target: 'flask',
      amount_ml: 0,
      level: 0,
    });
    expect(result.valid).toBe(true);
  });
});

describe('rule engine: contamination and equipment', () => {
  it('blocks pipetting directly from a stock bottle', () => {
    const lab = makeLab();
    const result = validateIntent(lab, {
      thought: 'Just one drop.',
      action: 'TITRATE_DROP',
      target: 'stock:bottle_naoh',
      amount_ml: 1,
    });
    expect(result.status).toBe('BLOCKED');
    expect(result.violations.map((violation) => violation.id)).toContain('CONTAM-01');
    expect(result.primary?.lesson).toContain('transfer beaker');
  });

  it('blocks titration with an empty burette', () => {
    const lab = makeLab({ burette: createBurette('naoh_0_1m', 0) });
    const result = validateIntent(lab, {
      thought: 'Deliver.',
      action: 'TITRATE_DROP',
      target: 'flask',
      amount_ml: 1,
    });
    expect(result.violations.map((violation) => violation.id)).toContain('BURETTE-01');
  });

  it('blocks heating an empty vessel', () => {
    const lab = makeLab();
    const result = validateIntent(lab, {
      thought: 'Flame on.',
      action: 'HEAT_VESSEL',
      target: 'beaker',
      amount_ml: 2,
      level: 2,
    });
    expect(result.violations.map((violation) => violation.id)).toContain('EMPTY-01');
  });

  it('blocks overfilling a vessel', () => {
    const lab = makeLab();
    lab.vessels.beaker = { ...lab.vessels.beaker, volumeMl: 240 };
    const result = validateIntent(lab, pour('water', 'beaker', 20));
    expect(result.violations.map((violation) => violation.id)).toContain('CAPACITY-01');
  });

  it('allows a clean titration with eye protection', () => {
    const lab = makeLab();
    const result = validateIntent(lab, {
      thought: 'One careful delivery.',
      action: 'TITRATE_DROP',
      target: 'flask',
      amount_ml: 0.5,
    });
    expect(result.valid).toBe(true);
    expect(result.evaluations.some((evaluation) => evaluation.ruleId === 'BURETTE-01')).toBe(true);
    expect(result.evaluations.some((evaluation) => evaluation.ruleId === 'PPE-01')).toBe(true);
  });

  it('reports multiple violations at once', () => {
    const lab = makeLab({ ppe: { goggles: false, gloves: false } });
    lab.vessels.waste_beaker = createVessel({
      id: 'waste_beaker',
      name: 'Hood waste beaker',
      volumeMl: 8,
      acidMmol: 288,
      location: 'hood',
    });
    const result = validateIntent(
      makeLab({
        ppe: { goggles: false, gloves: false },
        pipStation: 'fume_hood',
        hoodFanOn: true,
        vessels: lab.vessels,
      }),
      pour('water', 'waste_beaker', 20),
    );
    const ids = result.violations.map((violation) => violation.id);
    expect(ids).toContain('REACT-01');
    expect(ids).toContain('PPE-01');
    expect(result.violations.length).toBeGreaterThanOrEqual(2);
  });
});

describe('rule engine: malformed intentions', () => {
  it('blocks an unknown station', () => {
    const lab = makeLab();
    const result = validateIntent(lab, {
      thought: 'Go somewhere.',
      action: 'MOVE_TO',
      target: 'moon',
      amount_ml: 0,
    });
    expect(result.violations.map((violation) => violation.id)).toContain('ACTION-01');
  });

  it('blocks an unknown reagent', () => {
    const lab = makeLab();
    const result = validateIntent(lab, {
      thought: 'Pour the mystery.',
      action: 'POUR_REAGENT',
      target: 'unicorn_tears',
      amount_ml: 5,
      vessel: 'beaker',
    });
    expect(result.status).toBe('BLOCKED');
    expect(result.violations.map((violation) => violation.id)).toContain('REAGENT-01');
  });
});
