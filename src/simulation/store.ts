import { create } from 'zustand';
import {
  DEFAULT_ENGINE_SETTINGS,
  ACTION_LABELS,
  decideNextAction,
  describeIntent,
  type Decision,
  type DecisionContext,
  type EngineSettings,
  type GoalSnapshot,
  type Intent,
} from '../ai';
import { executeIntent } from './execute';
import { buildDecisionContext } from './context';
import {
  DEFAULT_SCENARIO_ID,
  getScenario,
  type ScenarioDefinition,
} from './scenarios';
import {
  MAX_RETRIES,
  MINUTES_PER_ACTION,
  MINUTES_PER_REFUSAL,
  createLesson,
  createLogEntry,
  initialClock,
} from './memory';
import type { ValidationResult } from '../rules/types';
import type {
  ClockState,
  LessonRecord,
  LogEntry,
  PipMood,
  RefusalState,
  RunState,
} from './types';

type NoticeKind = 'info' | 'warning' | 'success' | 'error';

interface SimulationState {
  scenarioId: string;
  scenario: ScenarioDefinition;
  lab: ReturnType<ScenarioDefinition['initialLab']>;
  clock: ClockState;
  goal: GoalSnapshot;
  log: LogEntry[];
  lessons: LessonRecord[];
  refusal: RefusalState | null;
  runState: RunState;
  speed: 1 | 3;
  busy: boolean;
  pipMood: PipMood;
  lastDecision: Decision | null;
  lastValidation: ValidationResult | null;
  notice: string | null;
  noticeKind: NoticeKind | null;
  studentNote: string;
  engine: EngineSettings;

  start: () => void;
  pause: () => void;
  toggleRun: () => void;
  setSpeed: (speed: 1 | 3) => void;
  stepOnce: () => Promise<void>;
  runCycle: () => Promise<void>;
  loadScenario: (id: string) => void;
  restart: () => void;
  setStudentNote: (note: string) => void;
  setActiveVessel: (id: string) => void;
  attemptStudentAction: (intent: Intent) => void;
  attemptChallenge: () => void;
  setEngine: (partial: Partial<EngineSettings>) => void;
  clearRefusal: () => void;
  dismissNotice: () => void;
}

function loadEngineSettings(): EngineSettings {
  const base = { ...DEFAULT_ENGINE_SETTINGS };
  if (typeof localStorage === 'undefined') return base;
  try {
    const raw = localStorage.getItem('titration-chronicles.engine');
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<EngineSettings>;
    return {
      ...base,
      mode: parsed.mode === 'live' ? 'live' : 'mock',
      endpoint: typeof parsed.endpoint === 'string' && parsed.endpoint ? parsed.endpoint : base.endpoint,
      model: typeof parsed.model === 'string' && parsed.model ? parsed.model : base.model,
      temperature: typeof parsed.temperature === 'number'
        ? Math.min(1, Math.max(0, parsed.temperature))
        : base.temperature,
      timeoutMs: typeof parsed.timeoutMs === 'number' ? parsed.timeoutMs : base.timeoutMs,
      // API keys are session-only and never persisted.
      apiKey: '',
    };
  } catch {
    return base;
  }
}

function persistEngineSettings(settings: EngineSettings): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem('titration-chronicles.engine', JSON.stringify({
      mode: settings.mode,
      endpoint: settings.endpoint,
      model: settings.model,
      temperature: settings.temperature,
      timeoutMs: settings.timeoutMs,
    }));
  } catch {
    // Persistence is a convenience; the lab still works without it.
  }
}

function initialState(scenarioId: string, engine: EngineSettings): Pick<
  SimulationState,
  | 'scenarioId'
  | 'scenario'
  | 'lab'
  | 'clock'
  | 'goal'
  | 'log'
  | 'lessons'
  | 'refusal'
  | 'runState'
  | 'speed'
  | 'busy'
  | 'pipMood'
  | 'lastDecision'
  | 'lastValidation'
  | 'notice'
  | 'noticeKind'
  | 'studentNote'
  | 'engine'
> {
  const scenario = getScenario(scenarioId);
  const lab = scenario.initialLab();
  const clock = initialClock();
  const log = [
    createLogEntry(clock, 'system', scenario.title, scenario.lede),
  ];
  return {
    scenarioId: scenario.id,
    scenario,
    lab,
    clock,
    goal: scenario.evaluateGoal(lab),
    log,
    lessons: [],
    refusal: null,
    runState: 'idle',
    speed: 1,
    busy: false,
    pipMood: 'curious',
    lastDecision: null,
    lastValidation: null,
    notice: null,
    noticeKind: null,
    studentNote: '',
    engine,
  };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export const useSimulation = create<SimulationState>((set, get) => ({
  ...initialState(DEFAULT_SCENARIO_ID, loadEngineSettings()),

  start: () => {
    const state = get();
    if (state.runState === 'complete' || state.busy) return;
    set({ runState: 'running', notice: null, noticeKind: null });
  },

  pause: () => set({ runState: 'paused' }),

  toggleRun: () => {
    const state = get();
    if (state.runState === 'running') set({ runState: 'paused' });
    else state.start();
  },

  setSpeed: (speed) => set({ speed }),

  stepOnce: async () => {
    const state = get();
    if (state.busy || state.runState === 'complete') return;
    set({ runState: 'paused' });
    await get().runCycle();
  },

  runCycle: async () => {
    const opening = get();
    if (opening.busy || opening.runState === 'complete') return;
    set({ busy: true, refusal: null });

    let attempt = 0;
    let retry: DecisionContext['retry'] = null;

    while (attempt <= MAX_RETRIES) {
      const state = get();
      if (state.runState === 'complete') {
        set({ busy: false });
        return;
      }
      const scenario = getScenario(state.scenarioId);
      const context = buildDecisionContext({
        lab: state.lab,
        scenario,
        clock: state.clock,
        log: state.log,
        lessons: state.lessons,
        retry,
        studentNote: state.studentNote,
        mood: state.pipMood,
      });

      let decision: Decision;
      try {
        decision = await decideNextAction(context, state.engine);
      } catch (error) {
        set({
          busy: false,
          notice: `Pip could not decide: ${(error as Error).message}`,
          noticeKind: 'error',
          pipMood: 'sheepish',
        });
        return;
      }

      set({
        lastDecision: decision,
        ...(decision.error
          ? { notice: `Live model unavailable — mock fallback engaged. ${decision.error}`, noticeKind: 'warning' as const }
          : {}),
      });

      const execution = executeIntent(state.lab, decision.intent);

      if (execution.ok) {
        const nextClock: ClockState = {
          minute: state.clock.minute + MINUTES_PER_ACTION,
          step: state.clock.step + 1,
        };
        const goal = scenario.evaluateGoal(execution.lab);
        const entry = createLogEntry(
          state.clock,
          'safe',
          ACTION_LABELS[decision.intent.action],
          execution.summary,
        );
        const complete = goal.met;
        set({
          lab: execution.lab,
          clock: nextClock,
          goal,
          log: [entry, ...state.log].slice(0, 120),
          lastValidation: execution.validation,
          refusal: complete ? null : state.refusal,
          busy: false,
          pipMood: complete ? 'triumphant' : 'cheerful',
          runState: complete ? 'complete' : state.runState,
          notice: complete ? 'Experiment complete. The notebook has the full story.' : null,
          noticeKind: complete ? 'success' : null,
        });
        return;
      }

      const violation = execution.validation.primary;
      if (!violation) {
        set({
          busy: false,
          notice: 'Pip found no safe interpretation of that action.',
          noticeKind: 'error',
          pipMood: 'sheepish',
        });
        return;
      }

      const lesson = createLesson(
        violation.id,
        violation.title,
        violation.category,
        violation.lesson,
        state.clock,
      );
      const entry = createLogEntry(
        state.clock,
        'blocked',
        ACTION_LABELS[decision.intent.action],
        `${violation.detail} Lesson: ${violation.lesson}`,
        {
          ruleId: violation.id,
          ruleTitle: violation.title,
          lesson: violation.lesson,
        },
      );
      const nonce = (state.refusal?.nonce ?? 0) + 1;
      const nextClock: ClockState = {
        minute: state.clock.minute + MINUTES_PER_REFUSAL,
        step: state.clock.step,
      };

      set({
        lessons: [lesson, ...state.lessons].slice(0, 60),
        log: [entry, ...state.log].slice(0, 120),
        refusal: {
          ruleId: violation.id,
          title: violation.title,
          category: violation.category,
          lesson: violation.lesson,
          detail: violation.detail,
          nonce,
        },
        lastValidation: execution.validation,
        clock: nextClock,
        pipMood: 'sheepish',
        notice: `REFUSED · ${violation.title}`,
        noticeKind: 'warning',
      });

      attempt += 1;
      if (attempt > MAX_RETRIES) {
        set((current) => ({
          busy: false,
          runState: current.runState === 'running' ? 'paused' : current.runState,
          clock: { ...current.clock, step: current.clock.step + 1 },
          notice: 'Pip is stuck after two corrections. Add a clue or take the controls.',
          noticeKind: 'error',
        }));
        return;
      }

      retry = {
        attempt,
        blockedRule: violation.id,
        blockedTitle: violation.title,
        lesson: violation.lesson,
      };
      await sleep(1600);
    }

    set({ busy: false });
  },

  loadScenario: (id) => {
    const engine = get().engine;
    set((state) => ({
      ...initialState(id, engine),
      speed: state.speed,
    }));
  },

  restart: () => get().loadScenario(get().scenarioId),

  setStudentNote: (note) => set({ studentNote: note.slice(0, 500) }),

  setActiveVessel: (id) => {
    const state = get();
    if (!state.lab.vessels[id]) return;
    set({ lab: { ...state.lab, activeVesselId: id, updatedAt: Date.now() } });
  },

  attemptStudentAction: (intent) => {
    const state = get();
    if (state.busy || state.runState === 'complete') return;
    const scenario = getScenario(state.scenarioId);
    const execution = executeIntent(state.lab, intent);
    const decision: Decision = {
      intent,
      raw: JSON.stringify(intent, null, 2),
      source: 'student',
    };

    if (execution.ok) {
      const nextClock: ClockState = {
        minute: state.clock.minute + MINUTES_PER_ACTION,
        step: state.clock.step + 1,
      };
      const goal = scenario.evaluateGoal(execution.lab);
      const entry = createLogEntry(
        state.clock,
        'safe',
        `Student · ${describeIntent(intent)}`,
        execution.summary,
      );
      set({
        lab: execution.lab,
        clock: nextClock,
        goal,
        log: [entry, ...state.log].slice(0, 120),
        lastDecision: decision,
        lastValidation: execution.validation,
        refusal: null,
        busy: false,
        pipMood: goal.met ? 'triumphant' : 'cheerful',
        runState: goal.met ? 'complete' : state.runState,
        notice: goal.met
          ? 'Student override completed the experiment.'
          : 'Student override accepted. Pip is reading the new state.',
        noticeKind: goal.met ? 'success' : 'info',
      });
      return;
    }

    const violation = execution.validation.primary;
    if (!violation) return;
    const lesson = createLesson(
      violation.id,
      violation.title,
      violation.category,
      violation.lesson,
      state.clock,
    );
    const entry = createLogEntry(
      state.clock,
      'blocked',
      `Student · ${describeIntent(intent)}`,
      `${violation.detail} Lesson: ${violation.lesson}`,
      {
        ruleId: violation.id,
        ruleTitle: violation.title,
        lesson: violation.lesson,
      },
    );
    set({
      lessons: [lesson, ...state.lessons].slice(0, 60),
      log: [entry, ...state.log].slice(0, 120),
      lastDecision: decision,
      lastValidation: execution.validation,
      refusal: {
        ruleId: violation.id,
        title: violation.title,
        category: violation.category,
        lesson: violation.lesson,
        detail: violation.detail,
        nonce: (state.refusal?.nonce ?? 0) + 1,
      },
      clock: {
        minute: state.clock.minute + MINUTES_PER_REFUSAL,
        step: state.clock.step + 1,
      },
      pipMood: 'sheepish',
      notice: `REFUSED · ${violation.title}`,
      noticeKind: 'warning',
    });
  },

  attemptChallenge: () => {
    const scenario = getScenario(get().scenarioId);
    get().attemptStudentAction(scenario.challenge.intent);
  },

  setEngine: (partial) => {
    const next = { ...get().engine, ...partial };
    persistEngineSettings(next);
    set({ engine: next });
  },

  clearRefusal: () => set({ refusal: null }),
  dismissNotice: () => set({ notice: null, noticeKind: null }),
}));

export function scenarioGoal(lab: SimulationState['lab'], scenarioId: string): GoalSnapshot {
  return getScenario(scenarioId).evaluateGoal(lab);
}
