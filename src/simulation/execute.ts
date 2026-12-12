import type { AdditionEffects, LabState, StationId } from '../chemistry/types';
import { formatTemperature, formatVolume } from '../chemistry/ph';
import {
  addReagent,
  cloneLab,
  setHeatLevel,
  setStirring,
  titrate,
} from '../chemistry/engine';
import { STATION_LABELS } from '../chemistry/stations';
import type { Intent } from '../ai/types';
import { resolveIntent } from '../ai/resolveIntent';
import { validateIntent } from '../rules/ruleEngine';
import type { ValidationResult } from '../rules/types';

export interface ExecutionResult {
  ok: boolean;
  lab: LabState;
  validation: ValidationResult;
  summary: string;
  effects?: AdditionEffects;
  deliveredMl?: number;
  changedVesselId?: string;
}

export function executeIntent(lab: LabState, intent: Intent): ExecutionResult {
  const validation = validateIntent(lab, intent);
  if (!validation.valid) {
    return {
      ok: false,
      lab,
      validation,
      summary: validation.summary,
    };
  }

  const resolved = resolveIntent(lab, intent);
  const next = cloneLab(lab);
  let summary = '';
  let effects: AdditionEffects | undefined;
  let deliveredMl: number | undefined;
  let changedVesselId: string | undefined;

  switch (intent.action) {
    case 'EQUIP_PPE': {
      const target = resolved.ppeTarget ?? 'both';
      if (target === 'goggles' || target === 'both') next.ppe.goggles = true;
      if (target === 'gloves' || target === 'both') next.ppe.gloves = true;
      const pieces = [
        target === 'goggles' || target === 'both' ? 'splash goggles' : null,
        target === 'gloves' || target === 'both' ? 'nitrile gloves' : null,
      ].filter(Boolean);
      summary = `Pip snaps on ${pieces.join(' and ')}.`;
      break;
    }
    case 'MOVE_TO': {
      const station: StationId = resolved.station ?? 'bench';
      next.pipStation = station;
      summary = `Pip rolls to the ${STATION_LABELS[station].toLowerCase()}.`;
      break;
    }
    case 'TOGGLE_FUME_HOOD': {
      next.hoodFanOn = resolved.hoodTarget === 'toggle' ? !next.hoodFanOn : resolved.hoodTarget === 'on';
      summary = `The fume hood fan is ${next.hoodFanOn ? 'ON' : 'OFF'}.`;
      break;
    }
    case 'POUR_REAGENT': {
      if (!resolved.vessel || !resolved.reagentId) break;
      const addition = addReagent(resolved.vessel, resolved.reagentId, resolved.amount);
      next.vessels[resolved.vessel.id] = addition.vessel;
      next.activeVesselId = resolved.vessel.id;
      effects = addition.effects;
      changedVesselId = resolved.vessel.id;
      summary = `${addition.effects.message} pH ${addition.vessel.ph.toFixed(2)} · ${addition.vessel.color}`;
      break;
    }
    case 'TITRATE_DROP': {
      if (!resolved.vessel) break;
      const delivery = titrate(resolved.vessel, next.burette, resolved.amount);
      next.vessels[resolved.vessel.id] = delivery.vessel;
      next.burette = delivery.burette;
      next.activeVesselId = resolved.vessel.id;
      effects = delivery.effects;
      deliveredMl = Math.max(0, Math.min(resolved.amount, lab.burette.volumeMl));
      changedVesselId = resolved.vessel.id;
      summary = `Delivered ${deliveredMl.toFixed(2)} mL of ${delivery.burette.label}. ${delivery.effects.message}`;
      break;
    }
    case 'HEAT_VESSEL': {
      if (!resolved.vessel) break;
      const heated = setHeatLevel(resolved.vessel, resolved.level);
      next.vessels[resolved.vessel.id] = heated;
      changedVesselId = resolved.vessel.id;
      summary = resolved.level === 0
        ? `Burner under ${resolved.vessel.name} is OFF.`
        : `Burner under ${resolved.vessel.name} is level ${resolved.level}. Current temperature ${formatTemperature(heated.temperatureC)}.`;
      break;
    }
    case 'STIR': {
      if (!resolved.vessel) break;
      const active = resolved.level > 0 || resolved.amount > 0;
      const stirred = setStirring(resolved.vessel, active);
      next.vessels[resolved.vessel.id] = stirred;
      changedVesselId = resolved.vessel.id;
      summary = active
        ? `Magnetic stirrer spins ${resolved.vessel.name} (${formatVolume(resolved.vessel.volumeMl)}).`
        : `Stirring stopped in ${resolved.vessel.name}.`;
      break;
    }
    default:
      break;
  }

  next.updatedAt = Date.now();

  return {
    ok: true,
    lab: next,
    validation,
    summary,
    ...(effects ? { effects } : {}),
    ...(deliveredMl !== undefined ? { deliveredMl } : {}),
    ...(changedVesselId ? { changedVesselId } : {}),
  };
}
