import { acidMolarity, baseMolarity } from '../chemistry/engine';
import { REAGENTS } from '../chemistry/reagents';
import { STATION_LABELS } from '../chemistry/stations';
import type { LabState } from '../chemistry/types';
import {
  ACTION_TARGET_HINTS,
  LAB_ACTIONS,
  type DecisionContext,
  type MemoryLesson,
  type MemoryStep,
  type VesselSnapshot,
} from '../ai/types';
import type { ScenarioDefinition } from './scenarios';
import type { ClockState, LessonRecord, LogEntry, PipMood } from './types';
import { formatClock, toMemoryLessons, toMemorySteps } from './memory';

export interface BuildContextArgs {
  lab: LabState;
  scenario: ScenarioDefinition;
  clock: ClockState;
  log: LogEntry[];
  lessons: LessonRecord[];
  retry: DecisionContext['retry'];
  studentNote: string;
  mood: PipMood;
}

function snapshotVessel(lab: LabState, id: string): VesselSnapshot {
  const vessel = lab.vessels[id];
  return {
    id: vessel.id,
    name: vessel.name,
    location: vessel.location,
    capacityMl: vessel.capacityMl,
    volumeMl: vessel.volumeMl,
    acidMmol: vessel.acidMmol,
    baseMmol: vessel.baseMmol,
    acidMolarity: acidMolarity(vessel),
    baseMolarity: baseMolarity(vessel),
    ph: vessel.ph,
    temperatureC: vessel.temperatureC,
    indicator: vessel.indicator,
    color: vessel.color,
    appearance: vessel.appearanceLabel,
    carbonateMmol: vessel.carbonateMmol,
    co2Mmol: vessel.co2Mmol,
    sealed: vessel.sealed,
    stirring: vessel.stirring,
    heatLevel: vessel.heatLevel,
    precipitate: vessel.precipitateLabel,
    gas: vessel.gasLabel,
    ingredients: [...vessel.ingredients],
    additions: { ...vessel.additions },
  };
}

export function buildDecisionContext(args: BuildContextArgs): DecisionContext {
  const { lab, scenario, clock, log, lessons, retry, studentNote, mood } = args;
  const active = lab.vessels[lab.activeVesselId];
  const recentSteps: MemoryStep[] = toMemorySteps(log);
  const memoryLessons: MemoryLesson[] = toMemoryLessons(lessons);

  return {
    scenario: {
      id: scenario.id,
      title: scenario.title,
      difficulty: scenario.difficulty,
      goal: scenario.goal,
      instructions: scenario.instructions,
      successCriteria: scenario.successCriteria,
    },
    clock: {
      minute: clock.minute,
      label: formatClock(clock.minute),
      step: clock.step,
      minutesUntilNextDecision: 5,
    },
    pip: {
      station: lab.pipStation,
      stationLabel: STATION_LABELS[lab.pipStation],
      goggles: lab.ppe.goggles,
      gloves: lab.ppe.gloves,
      heldItem: null,
      mood,
    },
    apparatus: {
      hoodFanOn: lab.hoodFanOn,
      burnerLevel: active?.heatLevel ?? 0,
      stirrerOn: active?.stirring ?? false,
      burette: {
        volumeMl: lab.burette.volumeMl,
        capacityMl: lab.burette.capacityMl,
        label: lab.burette.label,
        reagentId: lab.burette.reagentId,
        molarity: REAGENTS[lab.burette.reagentId].molarity ?? lab.burette.molarity,
      },
    },
    vessels: Object.keys(lab.vessels).map((id) => snapshotVessel(lab, id)),
    activeVesselId: lab.activeVesselId,
    notebook: {
      recentSteps,
      lessons: memoryLessons,
    },
    availableReagents: scenario.reagents.map((id) => {
      const reagent = REAGENTS[id];
      return {
        id,
        name: reagent.name,
        hazard: reagent.hazard,
        volatile: Boolean(reagent.volatile),
        concentrated: Boolean(reagent.concentrated),
        kind: reagent.kind,
      };
    }),
    availableActions: LAB_ACTIONS.map((action) => ({
      action,
      targetHint: ACTION_TARGET_HINTS[action],
    })),
    ...(studentNote.trim() ? { studentNote: studentNote.trim() } : {}),
    retry,
  };
}
