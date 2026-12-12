import { isReagentId } from '../chemistry/reagents';
import { isStationId } from '../chemistry/stations';
import type { LabState, ReagentId, StationId, VesselState } from '../chemistry/types';
import type { Intent, PpeTarget } from './types';

export interface ResolvedIntent {
  action: Intent['action'];
  amount: number;
  level: number;
  reagentId?: ReagentId;
  vesselId?: string;
  vessel?: VesselState;
  station?: StationId;
  ppeTarget?: PpeTarget;
  hoodTarget: 'on' | 'off' | 'toggle';
  stockBottle: boolean;
  errors: string[];
}

export function resolveVesselId(lab: LabState, intent: Intent): string | undefined {
  if (intent.vessel && lab.vessels[intent.vessel]) return intent.vessel;
  if (lab.vessels[intent.target]) return intent.target;
  if (intent.target === 'active' || intent.target === 'active_vessel' || intent.target.length === 0) {
    return lab.activeVesselId;
  }
  if (isReagentId(intent.target)) return lab.activeVesselId;
  return undefined;
}

export function resolveReagentId(intent: Intent): ReagentId | undefined {
  if (intent.reagent && isReagentId(intent.reagent)) return intent.reagent;
  if (isReagentId(intent.target)) return intent.target;
  return undefined;
}

export function resolveIntent(lab: LabState, intent: Intent): ResolvedIntent {
  const errors: string[] = [];
  const target = intent.target ?? '';
  const levelRaw = intent.level ?? (intent.amount_ml >= 0 && intent.amount_ml <= 3 ? intent.amount_ml : 2);
  let vesselId: string | undefined;
  let reagentId: ReagentId | undefined;
  let station: StationId | undefined;
  let ppeTarget: PpeTarget | undefined;
  let hoodTarget: 'on' | 'off' | 'toggle' = 'toggle';
  let stockBottle = false;
  let level = Number.isFinite(levelRaw) ? levelRaw : 2;

  switch (intent.action) {
    case 'POUR_REAGENT': {
      reagentId = resolveReagentId(intent);
      vesselId = resolveVesselId(lab, intent);
      if (!reagentId) errors.push('No known reagent was named for the pour.');
      if (!vesselId) errors.push('No known receiving vessel was named for the pour.');
      level = 0;
      break;
    }
    case 'TITRATE_DROP': {
      const lower = target.toLowerCase();
      if (lower.startsWith('stock') || lower.includes('bottle') || lower.includes('reagent_bottle')) {
        stockBottle = true;
      } else {
        vesselId = resolveVesselId(lab, intent);
      }
      level = 0;
      break;
    }
    case 'HEAT_VESSEL':
    case 'STIR': {
      vesselId = resolveVesselId(lab, intent);
      if (!vesselId) errors.push('No known vessel was named for this operation.');
      level = intent.action === 'STIR' ? (intent.level ?? (intent.amount_ml === 0 ? 0 : 1)) : levelRaw;
      break;
    }
    case 'MOVE_TO': {
      if (isStationId(target)) station = target;
      else if (isStationId(intent.vessel)) station = intent.vessel;
      else errors.push(`Unknown station “${target}”.`);
      level = 0;
      break;
    }
    case 'EQUIP_PPE': {
      const candidate = intent.ppe ?? target.toLowerCase();
      if (candidate === 'goggles' || candidate === 'gloves' || candidate === 'both') {
        ppeTarget = candidate;
      } else {
        errors.push('PPE target must be goggles, gloves, or both.');
      }
      level = 0;
      break;
    }
    case 'TOGGLE_FUME_HOOD': {
      const lower = target.toLowerCase();
      if (lower === 'on' || lower === 'off' || lower === 'toggle') hoodTarget = lower;
      else if (intent.amount_ml > 0) hoodTarget = 'on';
      level = 0;
      break;
    }
    default: {
      errors.push(`Unknown action “${String(intent.action)}”.`);
    }
  }

  return {
    action: intent.action,
    amount: Number.isFinite(intent.amount_ml) ? Math.max(0, intent.amount_ml) : 0,
    level: Math.max(0, Math.min(3, level)),
    reagentId,
    vesselId,
    vessel: vesselId ? lab.vessels[vesselId] : undefined,
    station,
    ppeTarget,
    hoodTarget,
    stockBottle,
    errors,
  };
}
