import {
  clamp,
  formatVolume,
  liquidAppearance,
  phBand,
} from './ph';
import { REAGENTS } from './reagents';
import type {
  AdditionEffects,
  BuretteState,
  LabState,
  ReagentId,
  ThermalAdvance,
  VesselState,
} from './types';

export interface VesselSeed {
  id: string;
  name: string;
  capacityMl?: number;
  volumeMl?: number;
  acidMmol?: number;
  baseMmol?: number;
  carbonateMmol?: number;
  co2Mmol?: number;
  indicator?: VesselState['indicator'];
  temperatureC?: number;
  sealed?: boolean;
  onStirrer?: boolean;
  stirring?: boolean;
  heatLevel?: number;
  location?: VesselState['location'];
  ingredients?: string[];
  additions?: Partial<Record<ReagentId, number>>;
}

const HEAT_CAPACITY_GLASS = 36;
const WATER_HEAT_CAPACITY = 4.18;
const NEUTRALISATION_J_PER_MMOL = 57.3;
const CARBONATE_REACTION_J_PER_MMOL = 11;
const AMBIENT_C = 22;

export function heatCapacityJPerK(volumeMl: number): number {
  return Math.max(24, volumeMl * WATER_HEAT_CAPACITY + HEAT_CAPACITY_GLASS);
}

export function computePh(vessel: Pick<VesselState, 'volumeMl' | 'acidMmol' | 'baseMmol'>): number {
  const volumeL = Math.max(vessel.volumeMl, 0.05) / 1000;
  const netMmol = vessel.acidMmol - vessel.baseMmol;
  if (Math.abs(netMmol) < 1e-6) return 7;
  if (netMmol > 0) {
    const hydrogen = netMmol / 1000 / volumeL;
    return clamp(-Math.log10(Math.max(hydrogen, 1e-14)), 0, 7);
  }
  const hydroxide = -netMmol / 1000 / volumeL;
  return clamp(14 + Math.log10(Math.max(hydroxide, 1e-14)), 7, 14);
}

export function acidMolarity(vessel: VesselState): number {
  return vessel.volumeMl > 0 ? vessel.acidMmol / vessel.volumeMl : 0;
}

export function baseMolarity(vessel: VesselState): number {
  return vessel.volumeMl > 0 ? vessel.baseMmol / vessel.volumeMl : 0;
}

export function netAcidMmol(vessel: VesselState): number {
  return vessel.acidMmol - vessel.baseMmol;
}

export function isNeutral(vessel: VesselState, toleranceMmol = 0.01): boolean {
  return Math.abs(netAcidMmol(vessel)) <= toleranceMmol;
}

export function createVessel(seed: VesselSeed): VesselState {
  const base: VesselState = {
    id: seed.id,
    name: seed.name,
    capacityMl: seed.capacityMl ?? 250,
    volumeMl: Math.max(0, seed.volumeMl ?? 0),
    acidMmol: Math.max(0, seed.acidMmol ?? 0),
    baseMmol: Math.max(0, seed.baseMmol ?? 0),
    carbonateMmol: Math.max(0, seed.carbonateMmol ?? 0),
    co2Mmol: Math.max(0, seed.co2Mmol ?? 0),
    indicator: seed.indicator ?? 'none',
    temperatureC: seed.temperatureC ?? AMBIENT_C,
    ph: 7,
    sealed: seed.sealed ?? false,
    onStirrer: seed.onStirrer ?? false,
    stirring: seed.stirring ?? false,
    heatLevel: seed.heatLevel ?? 0,
    location: seed.location ?? 'bench',
    ingredients: seed.ingredients ?? [],
    additions: seed.additions ?? {},
    color: '#cfe9ef',
    opacity: 0.5,
    appearanceLabel: 'Clear',
    precipitateLabel: null,
    gasLabel: null,
  };
  return finaliseVessel(base);
}

export function finaliseVessel(vessel: VesselState): VesselState {
  const volumeMl = Math.max(0, vessel.volumeMl);
  const acidMmol = Math.max(0, vessel.acidMmol);
  const baseMmol = Math.max(0, vessel.baseMmol);
  const carbonateMmol = Math.max(0, vessel.carbonateMmol);
  const temperatureC = clamp(vessel.temperatureC, -5, 104);
  const ph = computePh({ volumeMl, acidMmol, baseMmol });
  const appearance = liquidAppearance({
    ...vessel,
    volumeMl,
    acidMmol,
    baseMmol,
    carbonateMmol,
    ph,
  });
  const gasLabel = vessel.co2Mmol > 0.005 ? `CO₂ · ${vessel.co2Mmol.toFixed(1)} mmol evolved` : null;
  const precipitateLabel = carbonateMmol > 0.05
    ? `CaCO₃ (s) · ${carbonateMmol.toFixed(1)} mmol undissolved`
    : null;

  return {
    ...vessel,
    volumeMl,
    acidMmol,
    baseMmol,
    carbonateMmol,
    temperatureC,
    ph,
    color: appearance.color,
    opacity: appearance.opacity,
    appearanceLabel: appearance.label,
    precipitateLabel,
    gasLabel,
  };
}

export function createBurette(reagentId: ReagentId, volumeMl: number, capacityMl = 50): BuretteState {
  const reagent = REAGENTS[reagentId];
  return {
    volumeMl: clamp(volumeMl, 0, capacityMl),
    capacityMl,
    reagentId,
    molarity: reagent.molarity ?? 0,
    label: reagent.shortName,
  };
}

interface AddOptions {
  /** Used by the rule engine dry-run to estimate the volume before the action. */
  ignoreCapacity?: boolean;
}

export function predictedVolumeAfter(vessel: VesselState, reagentId: ReagentId, amount: number): number {
  const reagent = REAGENTS[reagentId];
  if (reagent.kind === 'solid') return vessel.volumeMl;
  return vessel.volumeMl + Math.max(0, amount);
}

export function addReagent(
  vessel: VesselState,
  reagentId: ReagentId,
  amount: number,
  options: AddOptions = {},
): { vessel: VesselState; effects: AdditionEffects } {
  const reagent = REAGENTS[reagentId];
  const safeAmount = Math.max(0, amount);
  const beforeAcid = vessel.acidMmol;
  const beforeBase = vessel.baseMmol;
  const ingredients = new Set(vessel.ingredients);
  const additions = { ...vessel.additions };
  additions[reagentId] = (additions[reagentId] ?? 0) + safeAmount;
  ingredients.add(reagent.name);

  const next: VesselState = {
    ...vessel,
    additions,
    ingredients: [...ingredients],
    temperatureC: vessel.temperatureC,
  };

  if (reagent.kind === 'solid') {
    const moles = safeAmount / (reagent.molarMass ?? 100);
    next.carbonateMmol += moles * 1000;
  } else {
    const nextVolume = vessel.volumeMl + safeAmount;
    next.volumeMl = options.ignoreCapacity ? nextVolume : Math.min(vessel.capacityMl, nextVolume);
    if (reagent.indicator) next.indicator = reagent.indicator;
    if (reagent.molarity) {
      const mmol = safeAmount * reagent.molarity;
      next.acidMmol += mmol * (reagent.acidEquivalents ?? 0);
      next.baseMmol += mmol * (reagent.baseEquivalents ?? 0);
    }
  }

  let reactionHeatJ = 0;
  let gasMmol = 0;
  if (next.carbonateMmol > 0) {
    // Carbonate consumes only free acid. Base already present keeps that acid
    // neutralised, so using total acid here would over-consume the carbonate.
    const availableAcidMmol = Math.max(0, next.acidMmol - next.baseMmol);
    const reacted = Math.min(next.carbonateMmol, availableAcidMmol / 2);
    next.carbonateMmol -= reacted;
    next.acidMmol -= reacted * 2;
    next.co2Mmol += reacted;
    gasMmol = reacted;
    reactionHeatJ += reacted * CARBONATE_REACTION_J_PER_MMOL;
  }

  const neutralisedBefore = Math.min(beforeAcid, beforeBase);
  const neutralisedAfter = Math.min(next.acidMmol, next.baseMmol);
  const neutralisedMmol = Math.max(0, neutralisedAfter - neutralisedBefore);
  const neutralisationHeatJ = neutralisedMmol * NEUTRALISATION_J_PER_MMOL;

  let dilutionHeatJ = 0;
  if (reagent.concentrated && reagent.dilutionHeatJPerMmol && next.volumeMl > 0) {
    const mmol = reagent.kind === 'solid'
      ? (safeAmount / (reagent.molarMass ?? 100)) * 1000
      : safeAmount * (reagent.molarity ?? 0);
    dilutionHeatJ += mmol * reagent.dilutionHeatJPerMmol;
  }

  const totalHeatJ = neutralisationHeatJ + dilutionHeatJ + reactionHeatJ;
  const heatDeltaC = totalHeatJ / heatCapacityJPerK(next.volumeMl);
  next.temperatureC = clamp(next.temperatureC + heatDeltaC, -5, 104);

  // Stirring keeps a suspension visually mixed; settling is handled in the scene.
  const finalVessel = finaliseVessel(next);
  const unit = reagent.kind === 'solid' ? 'g' : 'mL';
  const parts = [`+${safeAmount.toFixed(reagent.kind === 'solid' ? 2 : 1)} ${unit} ${reagent.shortName}`];
  if (gasMmol > 0.001) parts.push(`${gasMmol.toFixed(1)} mmol CO₂ evolved`);
  if (heatDeltaC > 0.15) parts.push(`solution warmed by ${heatDeltaC.toFixed(1)} °C`);
  if (finalVessel.indicator !== vessel.indicator) parts.push(`${finalVessel.indicator} indicator added`);
  if (finalVessel.volumeMl > finalVessel.capacityMl + 0.001) parts.push('vessel overflowed');

  return {
    vessel: finalVessel,
    effects: {
      reagentId,
      amount: safeAmount,
      unit,
      gasMmol,
      neutralizedMmol: neutralisedMmol,
      heatDeltaC,
      bubbles: gasMmol > 0.001,
      message: `${parts.join(' · ')}. Final volume ${formatVolume(finalVessel.volumeMl)}.`,
    },
  };
}

export function titrate(
  vessel: VesselState,
  burette: BuretteState,
  amountMl: number,
): { vessel: VesselState; burette: BuretteState; effects: AdditionEffects } {
  const delivered = clamp(amountMl, 0, burette.volumeMl);
  const addition = addReagent(vessel, burette.reagentId, delivered);
  return {
    vessel: addition.vessel,
    burette: { ...burette, volumeMl: Math.max(0, burette.volumeMl - delivered) },
    effects: addition.effects,
  };
}

export function setHeatLevel(vessel: VesselState, level: number): VesselState {
  return finaliseVessel({ ...vessel, heatLevel: clamp(Math.round(level), 0, 3) });
}

export function setStirring(vessel: VesselState, stirring: boolean): VesselState {
  return { ...vessel, stirring };
}

export function setSealed(vessel: VesselState, sealed: boolean): VesselState {
  return { ...vessel, sealed, heatLevel: sealed ? 0 : vessel.heatLevel };
}

export function advanceThermal(vessel: VesselState, deltaSeconds: number): ThermalAdvance {
  const dt = clamp(deltaSeconds, 0, 30);
  if (dt <= 0) return { vessel, boiledMl: 0 };

  let temperatureC = vessel.temperatureC;
  let volumeMl = vessel.volumeMl;
  let boiledMl = 0;

  if (vessel.heatLevel > 0 && volumeMl > 0.05) {
    const joulesPerSecond = [0, 800, 1800, 3400][vessel.heatLevel] ?? 0;
    temperatureC += (joulesPerSecond * dt) / heatCapacityJPerK(volumeMl);
  }

  if (temperatureC > 99.5 && volumeMl > 0.05) {
    const boilRate = 0.012 + vessel.heatLevel * 0.035;
    boiledMl = Math.min(volumeMl, boilRate * dt);
    volumeMl -= boiledMl;
    temperatureC = Math.min(101.5, temperatureC);
  } else {
    temperatureC += (AMBIENT_C - temperatureC) * (1 - Math.exp(-0.006 * dt));
  }

  if (volumeMl < 0.05) {
    volumeMl = 0;
  }

  return {
    vessel: finaliseVessel({
      ...vessel,
      temperatureC: clamp(temperatureC, -5, 104),
      volumeMl,
    }),
    boiledMl,
  };
}

export function advanceLabThermal(lab: LabState, deltaSeconds: number): LabState {
  let changed = false;
  const vessels: Record<string, VesselState> = {};
  for (const [id, vessel] of Object.entries(lab.vessels)) {
    const advanced = advanceThermal(vessel, deltaSeconds);
    vessels[id] = advanced.vessel;
    if (advanced.vessel !== vessel) changed = true;
  }
  if (!changed) return lab;
  return { ...lab, vessels, updatedAt: Date.now() };
}

export function cloneLab(lab: LabState): LabState {
  return {
    ...lab,
    ppe: { ...lab.ppe },
    vessels: Object.fromEntries(
      Object.entries(lab.vessels).map(([id, vessel]) => [
        id,
        {
          ...vessel,
          ingredients: [...vessel.ingredients],
          additions: { ...vessel.additions },
        },
      ]),
    ),
    burette: { ...lab.burette },
  };
}

export function vesselSummary(vessel: VesselState): string {
  const contents = vessel.ingredients.length > 0 ? vessel.ingredients.join(', ') : 'empty';
  return `${vessel.name}: ${formatVolume(vessel.volumeMl)} · ${vessel.appearanceLabel} · pH ${vessel.ph.toFixed(2)} · ${phBand(vessel.ph)} · ${contents}`;
}

export function isVolatileHazard(reagentId: ReagentId): boolean {
  const reagent = REAGENTS[reagentId];
  return Boolean(reagent.volatile || reagent.fumeHoodRequired);
}

export function isCorrosiveReagent(reagentId: ReagentId): boolean {
  return Boolean(REAGENTS[reagentId].corrosive);
}

export function isConcentratedReagent(reagentId: ReagentId): boolean {
  return Boolean(REAGENTS[reagentId].concentrated);
}
