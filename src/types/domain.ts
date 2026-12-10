export type TimerPhase = 'focus' | 'shortBreak' | 'longBreak';

export type TimerStatus = 'idle' | 'running' | 'paused';

export type TaskCategory = 'Coding' | 'Study' | 'Writing' | 'Ops' | 'General';

export const TASK_CATEGORIES: readonly TaskCategory[] = [
  'Coding',
  'Study',
  'Writing',
  'Ops',
  'General',
] as const;

export type SessionTag = TaskCategory | 'Untagged';

export type SessionLogStatus = 'completed' | 'partial';

export interface SessionLog {
  readonly id: string;
  readonly taskId: string | null;
  readonly taskTitle: string;
  readonly tag: SessionTag;
  readonly durationMinutes: number;
  readonly startedAt: string;
  readonly completedAt: string;
  readonly status?: SessionLogStatus;
}

export interface TimerSettings {
  focusMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
  longBreakInterval: number;
  autoStartBreaks: boolean;
  autoStartFocus: boolean;
  logPartialSessions: boolean;
  muted: boolean;
  crtEnabled: boolean;
}

export interface TaskItem {
  id: string;
  title: string;
  category: TaskCategory;
  estimatedPomodoros: number;
  completedPomodoros: number;
  isCompleted: boolean;
  createdAt: number;
}

export interface SessionMetrics {
  dateKey: string;
  completedFocusBlocks: number;
  totalFocusMinutes: number;
}

export interface TimerSnapshot {
  phase: TimerPhase;
  status: TimerStatus;
  completedCycleCount: number;
  remainingMs: number;
  targetEndTime: number | null;
  totalDurationMs: number;
  sessionStartedAt?: number | null;
}

export interface AppPersistedState {
  version: number;
  settings: TimerSettings;
  tasks: TaskItem[];
  activeTaskId: string | null;
  metrics: SessionMetrics;
  timer: TimerSnapshot;
  sessionLogs: SessionLog[];
}

export const DEFAULT_SETTINGS: TimerSettings = {
  focusMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  longBreakInterval: 4,
  autoStartBreaks: false,
  autoStartFocus: false,
  logPartialSessions: true,
  muted: false,
  crtEnabled: true,
};