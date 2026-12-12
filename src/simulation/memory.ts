import type { MemoryLesson, MemoryStep } from '../ai/types';
import type {
  ClockState,
  LessonRecord,
  LogEntry,
  PipMood,
} from './types';

export const LAB_DAY_START_MINUTE = 8 * 60;
export const MINUTES_PER_ACTION = 5;
export const MINUTES_PER_REFUSAL = 1;
export const MAX_RETRIES = 2;

let idCounter = 0;

export function makeId(prefix: string): string {
  idCounter += 1;
  return `${prefix}-${idCounter.toString(36)}`;
}

export function formatClock(minuteOfDay: number): string {
  const normalised = ((Math.round(minuteOfDay) % 1440) + 1440) % 1440;
  const hours = Math.floor(normalised / 60);
  const minutes = normalised % 60;
  return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
}

export function initialClock(): ClockState {
  return { minute: LAB_DAY_START_MINUTE, step: 0 };
}

export function createLogEntry(
  clock: ClockState,
  status: LogEntry['status'],
  action: string,
  result: string,
  extra: Partial<LogEntry> = {},
): LogEntry {
  return {
    id: makeId('log'),
    step: clock.step,
    minute: clock.minute,
    time: formatClock(clock.minute),
    status,
    action,
    result,
    ...extra,
  };
}

export function createLesson(
  ruleId: string,
  title: string,
  category: string,
  lesson: string,
  clock: ClockState,
): LessonRecord {
  return {
    id: makeId('lesson'),
    ruleId,
    title,
    category,
    lesson,
    at: formatClock(clock.minute),
    minute: clock.minute,
    step: clock.step,
  };
}

export function toMemorySteps(log: LogEntry[], limit = 8): MemoryStep[] {
  return log
    .filter((entry) => entry.status !== 'system')
    .slice(0, limit)
    .map((entry) => ({
      step: entry.step,
      time: entry.time,
      action: entry.action,
      result: entry.status === 'blocked'
        ? `BLOCKED by ${entry.ruleId ?? 'the rule engine'}: ${entry.result}`
        : entry.result,
    }));
}

export function toMemoryLessons(lessons: LessonRecord[], limit = 6): MemoryLesson[] {
  return lessons.slice(0, limit).map((lesson) => ({
    ruleId: lesson.ruleId,
    title: lesson.title,
    category: lesson.category,
    lesson: lesson.lesson,
    at: lesson.at,
  }));
}

export function moodFor(state: {
  busy: boolean;
  refusal: unknown;
  confirmed: boolean;
  completion: boolean;
}): PipMood {
  if (state.completion) return 'triumphant';
  if (state.refusal) return 'sheepish';
  if (state.confirmed) return 'cheerful';
  if (state.busy) return 'focused';
  return 'curious';
}
