export type RunState = 'idle' | 'running' | 'paused' | 'complete';

export type PipMood = 'curious' | 'focused' | 'cheerful' | 'sheepish' | 'triumphant';

export interface ClockState {
  /** Minutes since midnight; the lab starts at 08:00. */
  minute: number;
  step: number;
}

export interface LogEntry {
  id: string;
  step: number;
  minute: number;
  time: string;
  status: 'safe' | 'blocked' | 'system';
  action: string;
  result: string;
  ruleId?: string;
  ruleTitle?: string;
  lesson?: string;
}

export interface LessonRecord {
  id: string;
  ruleId: string;
  title: string;
  category: string;
  lesson: string;
  at: string;
  minute: number;
  step: number;
}

export interface RefusalState {
  ruleId: string;
  title: string;
  category: string;
  lesson: string;
  detail: string;
  nonce: number;
}
