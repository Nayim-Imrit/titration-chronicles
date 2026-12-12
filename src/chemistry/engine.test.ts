import { describe, expect, it } from 'vitest';
import {
  addReagent,
  advanceThermal,
  acidMolarity,
  computePh,
  createBurette,
  createVessel,
  heatCapacityJPerK,
  isNeutral,
  setHeatLevel,
  titrate,
} from './engine';
import { liquidAppearance, phBand, universalIndicatorColor } from './ph';

describe('acid–base pH model', () => {
  it('computes the pH of 50 mL of 0.100 M HCl', () => {
    const flask = createVessel({
      id: 'flask',
      name: 'Flask',
      volumeMl: 50,
      acidMmol: 5,
    });
    expect(flask.ph).toBeCloseTo(1, 1);
    expect(acidMolarity(flask)).toBeCloseTo(0.1, 5);
  });

  it('reaches pH 7 at exact neutralisation', () => {
    const flask = createVessel({
      id: 'flask',
      name: 'Flask',
      volumeMl: 50,
      acidMmol: 5,
      indicator: 'phenolphthalein',
    });
    const burette = createBurette('naoh_0_1m', 50);
    const result = titrate(flask, burette, 50);
    expect(result.vessel.ph).toBeCloseTo(7, 5);
    expect(isNeutral(result.vessel)).toBe(true);
    expect(result.burette.volumeMl).toBe(0);
    expect(result.effects.message).toContain('Final volume');
  });

  it('turns basic after one extra drop of titrant', () => {
    const flask = createVessel({
      id: 'flask',
      name: 'Flask',
      volumeMl: 50,
      acidMmol: 5,
    });
    const burette = createBurette('naoh_0_1m', 60, 60);
    const result = titrate(flask, burette, 50.2);
    expect(result.vessel.ph).toBeGreaterThan(9);
    expect(phBand(result.vessel.ph)).not.toBe('Neutral');
  });

  it('handles basic solutions correctly', () => {
    const beaker = createVessel({
      id: 'beaker',
      name: 'Beaker',
      volumeMl: 100,
      baseMmol: 1,
    });
    expect(beaker.ph).toBeGreaterThan(11.9);
    expect(beaker.ph).toBeLessThan(12.1);
  });
});

describe('indicator visuals', () => {
  it('keeps phenolphthalein colourless at neutral pH and pink in base', () => {
    const neutral = createVessel({
      id: 'a',
      name: 'A',
      volumeMl: 100,
      acidMmol: 1,
      baseMmol: 1,
      indicator: 'phenolphthalein',
    });
    const basic = createVessel({
      id: 'b',
      name: 'B',
      volumeMl: 100,
      baseMmol: 0.2,
      indicator: 'phenolphthalein',
    });
    const neutralLook = liquidAppearance(neutral);
    const basicLook = liquidAppearance(basic);
    expect(neutralLook.label).toBe('Colourless');
    expect(basicLook.label).toMatch(/pink|Magenta/i);
    expect(basicLook.color).not.toBe(neutralLook.color);
  });

  it('maps the universal indicator spectrum through green at pH 7', () => {
    expect(universalIndicatorColor(0)).toBe('#d32f2f');
    expect(universalIndicatorColor(7)).toBe('#43a047');
    expect(universalIndicatorColor(14)).toBe('#4a148c');
    const vessel = createVessel({
      id: 'beaker',
      name: 'Beaker',
      volumeMl: 100,
      acidMmol: 2,
      baseMmol: 2,
      indicator: 'universal',
    });
    expect(vessel.color).toBe('#43a047');
  });
});

describe('carbonate gas evolution', () => {
  it('releases CO₂ and consumes acid when CaCO₃ is added', () => {
    const flask = createVessel({
      id: 'flask',
      name: 'Flask',
      volumeMl: 40,
      acidMmol: 40,
    });
    const result = addReagent(flask, 'caco3', 1.6);
    expect(result.effects.gasMmol).toBeGreaterThan(15);
    expect(result.effects.bubbles).toBe(true);
    expect(result.vessel.co2Mmol).toBeCloseTo(15.99, 1);
    expect(result.vessel.acidMmol).toBeCloseTo(40 - 15.99 * 2, 1);
    expect(result.vessel.carbonateMmol).toBeLessThan(0.1);
  });

  it('leaves excess carbonate as an undissolved solid', () => {
    const flask = createVessel({
      id: 'flask',
      name: 'Flask',
      volumeMl: 40,
      acidMmol: 10,
    });
    const result = addReagent(flask, 'caco3', 2);
    expect(result.vessel.acidMmol).toBeCloseTo(0, 6);
    expect(result.vessel.carbonateMmol).toBeGreaterThan(9);
    expect(result.vessel.precipitateLabel).toContain('CaCO₃');
  });
});

describe('exothermic dilution', () => {
  it('warms a water charge when concentrated sulfuric acid is added slowly', () => {
    const beaker = createVessel({
      id: 'beaker',
      name: 'Beaker',
      capacityMl: 250,
      volumeMl: 95,
      temperatureC: 22,
    });
    const result = addReagent(beaker, 'h2so4_18m', 3);
    expect(result.vessel.temperatureC).toBeGreaterThan(27);
    expect(result.vessel.temperatureC).toBeLessThan(45);
    expect(result.vessel.acidMmol).toBeCloseTo(108, 6);
    expect(result.effects.heatDeltaC).toBeGreaterThan(5);
  });

  it('uses a physically plausible heat capacity', () => {
    expect(heatCapacityJPerK(100)).toBeCloseTo(454, 5);
    expect(heatCapacityJPerK(0)).toBe(36);
  });
});

describe('thermal engine', () => {
  it('heats with the Bunsen burner, then cools toward ambient', () => {
    const flask = createVessel({
      id: 'flask',
      name: 'Flask',
      volumeMl: 100,
      temperatureC: 22,
    });
    const hot = advanceThermal(setHeatLevel(flask, 3), 4).vessel;
    expect(hot.temperatureC).toBeGreaterThan(50);
    const cooled = advanceThermal(setHeatLevel(hot, 0), 20).vessel;
    expect(cooled.temperatureC).toBeLessThan(hot.temperatureC);
  });

  it('never drops below ambient', () => {
    const beaker = createVessel({
      id: 'beaker',
      name: 'Beaker',
      volumeMl: 100,
      temperatureC: 10,
    });
    const warmed = advanceThermal(beaker, 10).vessel;
    expect(warmed.temperatureC).toBeGreaterThan(10);
    expect(warmed.temperatureC).toBeLessThan(22);
  });
});

describe('pH utility', () => {
  it('clamps the pH at physical bounds', () => {
    expect(computePh({ volumeMl: 100, acidMmol: 10_000, baseMmol: 0 })).toBe(0);
    expect(computePh({ volumeMl: 100, acidMmol: 0, baseMmol: 10_000 })).toBe(14);
  });
});
