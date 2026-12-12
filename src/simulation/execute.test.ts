import { describe, expect, it } from 'vitest';
import { createBurette, createVessel } from '../chemistry/engine';
import type { LabState } from '../chemistry/types';
import type { Intent } from '../ai/types';
import { executeIntent } from './execute';

function makeLab(overrides: Partial<LabState> = {}): LabState {
  const flask = createVessel({
    id: 'flask',
    name: 'Erlenmeyer flask',
    volumeMl: 50,
    acidMmol: 5,
    indicator: 'phenolphthalein',
    location: 'bench',
    additions: { water: 50, hcl_0_1m: 50, phenolphthalein: 0.2 },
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

function intent(partial: Partial<Intent> & Pick<Intent, 'action' | 'target'>): Intent {
  return {
    thought: 'Test.',
    amount_ml: 0,
    ...partial,
  };
}

describe('executeIntent', () => {
  it('refuses to change the lab when the rule engine blocks', () => {
    const lab = makeLab({ ppe: { goggles: false, gloves: true } });
    const result = executeIntent(lab, intent({
      action: 'POUR_REAGENT',
      target: 'water',
      reagent: 'water',
      vessel: 'beaker',
      amount_ml: 20,
    }));
    expect(result.ok).toBe(false);
    expect(result.lab).toBe(lab);
    expect(result.validation.primary?.id).toBe('PPE-01');
  });

  it('equips goggles and gloves in one action', () => {
    const lab = makeLab({ ppe: { goggles: false, gloves: false } });
    const result = executeIntent(lab, intent({
      action: 'EQUIP_PPE',
      target: 'both',
      ppe: 'both',
    }));
    expect(result.ok).toBe(true);
    expect(result.lab.ppe).toEqual({ goggles: true, gloves: true });
    expect(result.summary).toContain('goggles');
  });

  it('moves Pip and toggles the hood fan', () => {
    const lab = makeLab();
    const moved = executeIntent(lab, intent({ action: 'MOVE_TO', target: 'fume_hood' }));
    expect(moved.ok).toBe(true);
    expect(moved.lab.pipStation).toBe('fume_hood');
    const fan = executeIntent(moved.lab, intent({ action: 'TOGGLE_FUME_HOOD', target: 'on' }));
    expect(fan.lab.hoodFanOn).toBe(true);
  });

  it('pours a liquid and updates volume and pH', () => {
    const lab = makeLab();
    const result = executeIntent(lab, intent({
      action: 'POUR_REAGENT',
      target: 'water',
      reagent: 'water',
      vessel: 'flask',
      amount_ml: 10,
    }));
    expect(result.ok).toBe(true);
    expect(result.lab.vessels.flask.volumeMl).toBe(60);
    expect(result.lab.vessels.flask.ph).toBeLessThan(1.1);
    expect(result.effects?.amount).toBe(10);
    expect(result.changedVesselId).toBe('flask');
  });

  it('titrates exactly to the equivalence point and drains the burette', () => {
    const lab = makeLab();
    const result = executeIntent(lab, intent({
      action: 'TITRATE_DROP',
      target: 'flask',
      amount_ml: 50,
    }));
    expect(result.ok).toBe(true);
    expect(result.lab.vessels.flask.ph).toBeCloseTo(7, 5);
    expect(result.lab.burette.volumeMl).toBe(0);
    expect(result.deliveredMl).toBe(50);
  });

  it('evolves carbon dioxide from calcium carbonate', () => {
    const lab = makeLab({
      ppe: { goggles: true, gloves: true },
      vessels: {
        ...makeLab().vessels,
        flask: createVessel({
          id: 'flask',
          name: 'Erlenmeyer flask',
          capacityMl: 500,
          volumeMl: 40.5,
          acidMmol: 40,
          indicator: 'universal',
          additions: { water: 40, hcl_1m: 40, universal: 0.5 },
        }),
      },
    });
    const result = executeIntent(lab, intent({
      action: 'POUR_REAGENT',
      target: 'caco3',
      reagent: 'caco3',
      vessel: 'flask',
      amount_ml: 1.6,
    }));
    expect(result.ok).toBe(true);
    expect(result.effects?.gasMmol).toBeGreaterThan(15);
    expect(result.lab.vessels.flask.co2Mmol).toBeGreaterThan(15);
    expect(result.lab.vessels.flask.acidMmol).toBeLessThan(9);
  });

  it('starts and stops stirring without changing the chemistry', () => {
    const lab = makeLab();
    const started = executeIntent(lab, intent({
      action: 'STIR',
      target: 'flask',
      amount_ml: 1,
      level: 1,
    }));
    expect(started.lab.vessels.flask.stirring).toBe(true);
    const stopped = executeIntent(started.lab, intent({
      action: 'STIR',
      target: 'flask',
      amount_ml: 0,
      level: 0,
    }));
    expect(stopped.lab.vessels.flask.stirring).toBe(false);
    expect(stopped.lab.vessels.flask.acidMmol).toBe(started.lab.vessels.flask.acidMmol);
  });

  it('sets the burner level and blocks heating a sealed vessel', () => {
    const lab = makeLab();
    const heated = executeIntent(lab, intent({
      action: 'HEAT_VESSEL',
      target: 'flask',
      amount_ml: 2,
      level: 2,
    }));
    expect(heated.ok).toBe(true);
    expect(heated.lab.vessels.flask.heatLevel).toBe(2);

    const sealed = makeLab();
    sealed.vessels.flask = { ...sealed.vessels.flask, sealed: true };
    const blocked = executeIntent(sealed, intent({
      action: 'HEAT_VESSEL',
      target: 'flask',
      amount_ml: 2,
      level: 2,
    }));
    expect(blocked.ok).toBe(false);
    expect(blocked.validation.primary?.id).toBe('PRESSURE-01');
  });
});
