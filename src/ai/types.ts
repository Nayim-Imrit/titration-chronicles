import type { ReagentId, StationId, VesselLocation } from '../chemistry/types';

export const LAB_ACTIONS = [
  'EQUIP_PPE',
  'MOVE_TO',
  'POUR_REAGENT',
  'TITRATE_DROP',
  'TOGGLE_FUME_HOOD',
  'HEAT_VESSEL',
  'STIR',
] as const;

export type LabAction = (typeof LAB_ACTIONS)[number];

export type PpeTarget = 'goggles' | 'gloves' | 'both';

export interface Intent {
  thought: string;
  action: LabAction;
  target: string;
  amount_ml: number;
  reagent?: ReagentId;
  vessel?: string;
  level?: number;
  ppe?: PpeTarget;
}

export type DecisionSource = 'mock' | 'live' | 'student';
export type EngineMode = 'mock' | 'live';

export interface EngineSettings {
  mode: EngineMode;
  endpoint: string;
  apiKey: string;
  model: string;
  temperature: number;
  timeoutMs: number;
}

export interface Decision {
  intent: Intent;
  raw: string;
  source: DecisionSource;
  model?: string;
  latencyMs?: number;
  error?: string;
}

export interface DecisionEngine {
  decide(context: DecisionContext): Promise<Decision>;
}

export interface VesselSnapshot {
  id: string;
  name: string;
  location: VesselLocation;
  capacityMl: number;
  volumeMl: number;
  acidMmol: number;
  baseMmol: number;
  acidMolarity: number;
  baseMolarity: number;
  ph: number;
  temperatureC: number;
  indicator: string;
  color: string;
  appearance: string;
  carbonateMmol: number;
  co2Mmol: number;
  sealed: boolean;
  stirring: boolean;
  heatLevel: number;
  precipitate: string | null;
  gas: string | null;
  ingredients: string[];
  additions: Partial<Record<ReagentId, number>>;
}

export interface MemoryStep {
  step: number;
  time: string;
  action: string;
  result: string;
}

export interface MemoryLesson {
  ruleId: string;
  title: string;
  category: string;
  lesson: string;
  at: string;
}

export interface GoalSnapshot {
  text: string;
  met: boolean;
  progress: number;
  criteria: Array<{ label: string; met: boolean; value: string }>;
}

export interface DecisionContext {
  scenario: {
    id: string;
    title: string;
    difficulty: string;
    goal: string;
    instructions: string[];
    successCriteria: string[];
  };
  clock: {
    minute: number;
    label: string;
    step: number;
    minutesUntilNextDecision: number;
  };
  pip: {
    station: StationId;
    stationLabel: string;
    goggles: boolean;
    gloves: boolean;
    heldItem: string | null;
    mood: string;
  };
  apparatus: {
    hoodFanOn: boolean;
    burnerLevel: number;
    stirrerOn: boolean;
    burette: {
      volumeMl: number;
      capacityMl: number;
      label: string;
      reagentId: ReagentId;
      molarity: number;
    };
  };
  vessels: VesselSnapshot[];
  activeVesselId: string;
  notebook: {
    recentSteps: MemoryStep[];
    lessons: MemoryLesson[];
  };
  availableReagents: Array<{
    id: ReagentId;
    name: string;
    hazard: string;
    volatile: boolean;
    concentrated: boolean;
    kind: string;
  }>;
  availableActions: Array<{ action: LabAction; targetHint: string }>;
  studentNote?: string;
  retry?: {
    attempt: number;
    blockedRule: string;
    blockedTitle: string;
    lesson: string;
  } | null;
}

export const DEFAULT_ENGINE_SETTINGS: EngineSettings = {
  mode: 'mock',
  endpoint: 'https://api.openai.com/v1/chat/completions',
  apiKey: '',
  model: 'gpt-4o-mini',
  temperature: 0.35,
  timeoutMs: 25_000,
};

export const ACTION_LABELS: Record<LabAction, string> = {
  EQUIP_PPE: 'Equip PPE',
  MOVE_TO: 'Move to station',
  POUR_REAGENT: 'Pour reagent',
  TITRATE_DROP: 'Titrate drop',
  TOGGLE_FUME_HOOD: 'Toggle fume hood',
  HEAT_VESSEL: 'Heat vessel',
  STIR: 'Stir',
};

export const ACTION_TARGET_HINTS: Record<LabAction, string> = {
  EQUIP_PPE: 'goggles | gloves | both',
  MOVE_TO: 'bench | fume_hood | sink | eyewash | stirrer | observation_tank',
  POUR_REAGENT: 'target = reagent id; vessel = vessel id (or active vessel)',
  TITRATE_DROP: 'target = vessel id; amount_ml is delivered from the burette',
  TOGGLE_FUME_HOOD: 'on | off | toggle',
  HEAT_VESSEL: 'target = vessel id; level = 0..3',
  STIR: 'target = vessel id; level = 0 (stop) or 1 (start)',
};

export function isLabAction(value: unknown): value is LabAction {
  return typeof value === 'string' && (LAB_ACTIONS as readonly string[]).includes(value);
}
