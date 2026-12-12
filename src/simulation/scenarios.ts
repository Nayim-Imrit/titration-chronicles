import { createBurette, createVessel } from '../chemistry/engine';
import type { LabState, ReagentId } from '../chemistry/types';
import type { GoalSnapshot, Intent } from '../ai/types';

export interface ScenarioChallenge {
  label: string;
  description: string;
  intent: Intent;
}

export interface ScenarioDefinition {
  id: string;
  title: string;
  subtitle: string;
  difficulty: string;
  accent: string;
  lede: string;
  goal: string;
  instructions: string[];
  successCriteria: string[];
  reagents: ReagentId[];
  trainingMistake: string;
  challenge: ScenarioChallenge;
  initialLab: () => LabState;
  evaluateGoal: (lab: LabState) => GoalSnapshot;
}

function makeGoal(
  text: string,
  criteria: Array<{ label: string; met: boolean; value: string }>,
  progress?: number,
): GoalSnapshot {
  const passed = criteria.filter((criterion) => criterion.met).length;
  return {
    text,
    criteria,
    met: passed === criteria.length,
    progress: progress ?? passed / criteria.length,
  };
}

function baseLab(lab: Omit<LabState, 'updatedAt'>): LabState {
  return { ...lab, updatedAt: 0 };
}

const titration: ScenarioDefinition = {
  id: 'acid-base-titration',
  title: 'The First Pink',
  subtitle: 'Strong acid × strong base, one deliberate drop at a time',
  difficulty: 'Intro',
  accent: '#e88fb4',
  lede:
    'A 50.00 mL aliquot of 0.100 M HCl waits under a pale phenolphthalein sky. The burette is charged with 0.100 M NaOH. Pip must find the equivalence point without sailing past it.',
  goal: 'Reach the equivalence point at pH 7.0 with phenolphthalein.',
  instructions: [
    'Equip splash goggles and nitrile gloves.',
    'Deliver 0.100 M NaOH from the burette in measured aliquots.',
    'Slow down near the endpoint and stop at exact equivalence.',
    'Read the pale-pink endpoint against the white tile.',
  ],
  successCriteria: [
    'Phenolphthalein is present in the flask.',
    'Acid and base equivalents match within 0.01 mmol.',
    'The final pH is between 6.8 and 7.2.',
  ],
  reagents: ['water', 'hcl_0_1m', 'naoh_0_1m', 'phenolphthalein'],
  trainingMistake: 'Pip will reach for the burette before putting goggles on.',
  challenge: {
    label: 'Draw NaOH straight from the stock bottle',
    description: 'A tempting shortcut. The rule engine should refuse it with CONTAM-01.',
    intent: {
      thought: 'One quick pull from the stock bottle will save a beaker.',
      action: 'TITRATE_DROP',
      target: 'stock:bottle_naoh',
      amount_ml: 1,
    },
  },
  initialLab: () => baseLab({
    ppe: { goggles: false, gloves: false },
    pipStation: 'bench',
    hoodFanOn: false,
    vessels: {
      flask: createVessel({
        id: 'flask',
        name: 'Erlenmeyer flask',
        capacityMl: 250,
        volumeMl: 50,
        acidMmol: 5,
        indicator: 'phenolphthalein',
        location: 'bench',
        ingredients: ['Distilled water', 'Hydrochloric acid, 0.100 M', 'Phenolphthalein indicator'],
        additions: { water: 50, hcl_0_1m: 50, phenolphthalein: 0.2 },
      }),
      beaker: createVessel({
        id: 'beaker',
        name: 'Transfer beaker',
        capacityMl: 250,
        volumeMl: 0,
        location: 'bench',
      }),
      waste_beaker: createVessel({
        id: 'waste_beaker',
        name: 'Hood waste beaker',
        capacityMl: 250,
        volumeMl: 0,
        location: 'hood',
      }),
    },
    activeVesselId: 'flask',
    burette: createBurette('naoh_0_1m', 50),
  }),
  evaluateGoal: (lab) => {
    const flask = lab.vessels.flask;
    if (!flask) return makeGoal('Flask missing.', []);
    const balance = Math.abs(flask.acidMmol - flask.baseMmol);
    const indicator = flask.indicator === 'phenolphthalein';
    const neutral = balance <= 0.01;
    const phOk = flask.ph >= 6.8 && flask.ph <= 7.2;
    const progress = 0.2 * (indicator ? 1 : 0)
      + 0.5 * (1 - Math.min(1, balance / 5))
      + 0.3 * (phOk ? 1 : 0);
    return makeGoal(
      'Reach the equivalence point at pH 7.0 with phenolphthalein.',
      [
        { label: 'Indicator present', met: indicator, value: flask.indicator },
        { label: 'Equivalence ±0.01 mmol', met: neutral, value: `Δ ${balance.toFixed(2)} mmol` },
        { label: 'pH 6.8–7.2', met: phOk, value: `pH ${flask.ph.toFixed(2)}` },
      ],
      progress,
    );
  },
};

const gas: ScenarioDefinition = {
  id: 'carbonate-gas',
  title: 'The Chalk Fountain',
  subtitle: 'Carbonate, acid, and a column of CO₂',
  difficulty: 'Intermediate',
  accent: '#f0c66b',
  lede:
    'Calcium carbonate meets hydrochloric acid in an Erlenmeyer flask. Universal indicator swims from red through orange to green. Pip must evolve the gas, neutralise the leftover acid, and leave a visible chalk excess.',
  goal: 'Evolve at least 12 mmol CO₂, neutralise the acid, and leave visible excess CaCO₃.',
  instructions: [
    'Keep goggles and gloves on; universal indicator is already charged.',
    'Add 1.60 g of calcium carbonate to the acid.',
    'Back-titrate the unreacted acid with 1.00 M NaOH.',
    'Finish with a 0.50 g pinch of carbonate for the final chalky tableau.',
  ],
  successCriteria: [
    'At least 12 mmol of CO₂ has evolved.',
    'Acid and base equivalents match within 0.01 mmol.',
    'The final pH is between 6.8 and 7.2.',
    'At least 2 mmol of undissolved CaCO₃ remains.',
  ],
  reagents: ['water', 'hcl_1m', 'naoh_1m', 'caco3', 'universal'],
  trainingMistake: 'Pip will try to pipette straight from the NaOH stock bottle.',
  challenge: {
    label: 'Pipette from the NaOH stock bottle',
    description: 'A contamination trap. The rule engine should return CONTAM-01.',
    intent: {
      thought: 'The stock bottle is right there. One dip cannot hurt.',
      action: 'TITRATE_DROP',
      target: 'stock:bottle_naoh',
      amount_ml: 1,
    },
  },
  initialLab: () => baseLab({
    ppe: { goggles: true, gloves: true },
    pipStation: 'bench',
    hoodFanOn: false,
    vessels: {
      flask: createVessel({
        id: 'flask',
        name: 'Erlenmeyer flask',
        capacityMl: 500,
        volumeMl: 40.5,
        acidMmol: 40,
        indicator: 'universal',
        location: 'bench',
        ingredients: ['Distilled water', 'Hydrochloric acid, 1.00 M', 'Universal indicator'],
        additions: { water: 40, hcl_1m: 40, universal: 0.5 },
      }),
      beaker: createVessel({
        id: 'beaker',
        name: 'Transfer beaker',
        capacityMl: 250,
        volumeMl: 0,
        location: 'bench',
      }),
      waste_beaker: createVessel({
        id: 'waste_beaker',
        name: 'Hood waste beaker',
        capacityMl: 250,
        volumeMl: 0,
        location: 'hood',
      }),
    },
    activeVesselId: 'flask',
    burette: createBurette('naoh_1m', 50),
  }),
  evaluateGoal: (lab) => {
    const flask = lab.vessels.flask;
    if (!flask) return makeGoal('Flask missing.', []);
    const balance = Math.abs(flask.acidMmol - flask.baseMmol);
    const neutral = balance <= 0.01;
    const phOk = flask.ph >= 6.8 && flask.ph <= 7.2;
    const co2Ok = flask.co2Mmol >= 12;
    const excessOk = flask.carbonateMmol >= 2;
    const progress = 0.25 * Math.min(1, flask.co2Mmol / 12)
      + 0.25 * (1 - Math.min(1, balance / 40))
      + 0.25 * (phOk ? 1 : 0)
      + 0.25 * Math.min(1, flask.carbonateMmol / 2);
    return makeGoal(
      'Evolve at least 12 mmol CO₂, neutralise the acid, and leave visible excess CaCO₃.',
      [
        { label: 'CO₂ ≥ 12 mmol', met: co2Ok, value: `${flask.co2Mmol.toFixed(1)} mmol` },
        { label: 'Neutral ±0.01 mmol', met: neutral, value: `Δ ${balance.toFixed(2)} mmol` },
        { label: 'pH 6.8–7.2', met: phOk, value: `pH ${flask.ph.toFixed(2)}` },
        { label: 'Excess CaCO₃ ≥ 2 mmol', met: excessOk, value: `${flask.carbonateMmol.toFixed(1)} mmol` },
      ],
      progress,
    );
  },
};

const dilution: ScenarioDefinition = {
  id: 'exothermic-dilution',
  title: 'The Quiet Volcano',
  subtitle: 'Concentrated sulfuric acid, water, and a hood that saves the day',
  difficulty: 'Advanced',
  accent: '#f2a25c',
  lede:
    'Three millilitres of 18 M sulfuric acid must be diluted into 95 mL of water. The enthalpy is unforgiving and the vapour wants out. Water goes in first; acid follows in a thin stream; the hood fan never stops.',
  goal: 'Dilute 3 mL of concentrated H₂SO₄ into 95 mL of water under the hood, keeping the mixture below 60 °C.',
  instructions: [
    'Move Pip to the fume hood and start the fan before opening the acid.',
    'Place the receiving beaker inside the hood.',
    'Pour 95 mL of distilled water first.',
    'Add 3.0 mL of concentrated H₂SO₄ slowly, with stirring.',
    'Keep the final temperature below 60 °C.',
  ],
  successCriteria: [
    'At least 90 mL of water was added first.',
    '3.0 ± 0.2 mL of concentrated H₂SO₄ was added.',
    'The final acid strength is between 0.9 and 1.3 N.',
    'The mixture stays at or below 60 °C.',
    'The hood fan is ON and the beaker is inside the hood.',
  ],
  reagents: ['water', 'h2so4_18m', 'hcl_12m'],
  trainingMistake: 'Pip will try to open the concentrated acid at the bench before starting the fan.',
  challenge: {
    label: 'Add water to the acid waste beaker',
    description: 'A textbook exotherm trap. The rule engine should return REACT-01.',
    intent: {
      thought: 'The waste beaker looks low. I will top it up with water.',
      action: 'POUR_REAGENT',
      target: 'water',
      reagent: 'water',
      vessel: 'waste_beaker',
      amount_ml: 20,
    },
  },
  initialLab: () => baseLab({
    ppe: { goggles: true, gloves: true },
    pipStation: 'bench',
    hoodFanOn: false,
    vessels: {
      beaker: createVessel({
        id: 'beaker',
        name: 'Hood beaker',
        capacityMl: 250,
        volumeMl: 0,
        location: 'hood',
      }),
      flask: createVessel({
        id: 'flask',
        name: 'Erlenmeyer flask',
        capacityMl: 250,
        volumeMl: 0,
        location: 'bench',
      }),
      waste_beaker: createVessel({
        id: 'waste_beaker',
        name: 'Acid waste beaker',
        capacityMl: 250,
        volumeMl: 8,
        acidMmol: 288,
        temperatureC: 22,
        location: 'hood',
        ingredients: ['Sulfuric acid, concentrated 18 M'],
        additions: { h2so4_18m: 8 },
      }),
    },
    activeVesselId: 'beaker',
    burette: createBurette('naoh_0_1m', 50),
  }),
  evaluateGoal: (lab) => {
    const beaker = lab.vessels.beaker;
    if (!beaker) return makeGoal('Beaker missing.', []);
    const waterAdded = beaker.additions.water ?? 0;
    const acidAdded = beaker.additions.h2so4_18m ?? 0;
    const strength = beaker.volumeMl > 0 ? beaker.acidMmol / beaker.volumeMl : 0;
    const waterOk = waterAdded >= 90;
    const acidOk = acidAdded >= 2.8 && acidAdded <= 3.2;
    const strengthOk = strength >= 0.9 && strength <= 1.3;
    const tempOk = beaker.temperatureC <= 60;
    const hoodOk = lab.hoodFanOn && beaker.location === 'hood';
    const progress = 0.15 * (waterOk ? 1 : 0)
      + 0.2 * (acidOk ? 1 : 0)
      + 0.25 * (strengthOk ? 1 : 0)
      + 0.2 * (tempOk ? 1 : 0)
      + 0.2 * (hoodOk ? 1 : 0);
    return makeGoal(
      'Dilute 3 mL of concentrated H₂SO₄ into 95 mL of water under the hood, keeping the mixture below 60 °C.',
      [
        { label: 'Water ≥ 90 mL', met: waterOk, value: `${waterAdded.toFixed(1)} mL` },
        { label: 'Acid 3.0 ± 0.2 mL', met: acidOk, value: `${acidAdded.toFixed(2)} mL` },
        { label: 'Strength 0.9–1.3 N', met: strengthOk, value: `${strength.toFixed(2)} N` },
        { label: 'Temperature ≤ 60 °C', met: tempOk, value: `${beaker.temperatureC.toFixed(1)} °C` },
        { label: 'Hood fan ON', met: hoodOk, value: hoodOk ? 'ON' : 'OFF / outside hood' },
      ],
      progress,
    );
  },
};

export const SCENARIOS: ScenarioDefinition[] = [titration, gas, dilution];

export const DEFAULT_SCENARIO_ID = titration.id;

export function getScenario(id: string): ScenarioDefinition {
  return SCENARIOS.find((scenario) => scenario.id === id) ?? SCENARIOS[0];
}
