import {
  AppPersistedState,
  DEFAULT_SETTINGS,
  SessionLog,
  SessionLogStatus,
  SessionMetrics,
  SessionTag,
  TaskCategory,
  TaskItem,
  TASK_CATEGORIES,
  TimerPhase,
  TimerSettings,
  TimerSnapshot,
  TimerStatus,
} from '../../types/domain';

export abstract class StorageAdapter {
  abstract load(): AppPersistedState;
  abstract save(state: AppPersistedState): void;
  abstract clear(): void;
}

const STORAGE_KEY = 'neon_chrono_state_v1';
const CURRENT_SCHEMA_VERSION = 1;

export function getTodayDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function createDefaultState(): AppPersistedState {
  const focusMs = DEFAULT_SETTINGS.focusMinutes * 60_000;
  return {
    version: CURRENT_SCHEMA_VERSION,
    settings: { ...DEFAULT_SETTINGS },
    tasks: [],
    activeTaskId: null,
    metrics: {
      dateKey: getTodayDateKey(),
      completedFocusBlocks: 0,
      totalFocusMinutes: 0,
    },
    timer: {
      phase: 'focus',
      status: 'idle',
      completedCycleCount: 0,
      remainingMs: focusMs,
      targetEndTime: null,
      totalDurationMs: focusMs,
      sessionStartedAt: null,
    },
    sessionLogs: [],
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return fallback;
  }
  return Math.min(max, Math.max(min, Math.round(value)));
}

function sanitizeSettings(raw: unknown): TimerSettings {
  if (!isRecord(raw)) {
    return { ...DEFAULT_SETTINGS };
  }
  return {
    focusMinutes: clampNumber(raw.focusMinutes, 1, 120, DEFAULT_SETTINGS.focusMinutes),
    shortBreakMinutes: clampNumber(
      raw.shortBreakMinutes,
      1,
      60,
      DEFAULT_SETTINGS.shortBreakMinutes
    ),
    longBreakMinutes: clampNumber(
      raw.longBreakMinutes,
      1,
      90,
      DEFAULT_SETTINGS.longBreakMinutes
    ),
    longBreakInterval: clampNumber(
      raw.longBreakInterval,
      2,
      8,
      DEFAULT_SETTINGS.longBreakInterval
    ),
    autoStartBreaks:
      typeof raw.autoStartBreaks === 'boolean'
        ? raw.autoStartBreaks
        : DEFAULT_SETTINGS.autoStartBreaks,
    autoStartFocus:
      typeof raw.autoStartFocus === 'boolean'
        ? raw.autoStartFocus
        : DEFAULT_SETTINGS.autoStartFocus,
    logPartialSessions:
      typeof raw.logPartialSessions === 'boolean'
        ? raw.logPartialSessions
        : DEFAULT_SETTINGS.logPartialSessions,
    muted: typeof raw.muted === 'boolean' ? raw.muted : DEFAULT_SETTINGS.muted,
    crtEnabled:
      typeof raw.crtEnabled === 'boolean' ? raw.crtEnabled : DEFAULT_SETTINGS.crtEnabled,
  };
}

function isTaskCategory(value: unknown): value is TaskCategory {
  return typeof value === 'string' && (TASK_CATEGORIES as readonly string[]).includes(value);
}

function isSessionTag(value: unknown): value is SessionTag {
  return value === 'Untagged' || isTaskCategory(value);
}

function isSessionLogStatus(value: unknown): value is SessionLogStatus {
  return value === 'completed' || value === 'partial';
}

function isValidIsoTimestamp(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const ms = Date.parse(value);
  return Number.isFinite(ms);
}

export function sanitizeSessionLogRecord(raw: unknown): SessionLog | null {
  if (!isRecord(raw)) return null;
  if (typeof raw.id !== 'string' || !raw.id.trim()) return null;
  if (!isValidIsoTimestamp(raw.startedAt) || !isValidIsoTimestamp(raw.completedAt)) {
    return null;
  }

  const taskTitle =
    typeof raw.taskTitle === 'string' && raw.taskTitle.trim()
      ? raw.taskTitle.trim()
      : 'Unbound Focus Session';

  return {
    id: raw.id,
    taskId: typeof raw.taskId === 'string' && raw.taskId.trim() ? raw.taskId : null,
    taskTitle,
    tag: isSessionTag(raw.tag) ? raw.tag : 'Untagged',
    durationMinutes: clampNumber(raw.durationMinutes, 1, 240, 1),
    startedAt: new Date(raw.startedAt).toISOString(),
    completedAt: new Date(raw.completedAt).toISOString(),
    status: isSessionLogStatus(raw.status) ? raw.status : 'completed',
  };
}

export function sanitizeSessionLogs(raw: unknown): SessionLog[] {
  if (!Array.isArray(raw)) {
    return [];
  }
  const seenIds = new Set<string>();
  const logs: SessionLog[] = [];

  for (const item of raw) {
    const parsed = sanitizeSessionLogRecord(item);
    if (!parsed || seenIds.has(parsed.id)) continue;
    seenIds.add(parsed.id);
    logs.push(parsed);
  }

  return logs.sort((a, b) => Date.parse(a.completedAt) - Date.parse(b.completedAt));
}

function sanitizeTasks(raw: unknown): TaskItem[] {
  if (!Array.isArray(raw)) {
    return [];
  }
  const tasks: TaskItem[] = [];
  for (const item of raw) {
    if (!isRecord(item)) continue;
    if (typeof item.id !== 'string' || typeof item.title !== 'string') continue;
    const trimmedTitle = item.title.trim();
    if (!trimmedTitle) continue;

    tasks.push({
      id: item.id,
      title: trimmedTitle,
      category: isTaskCategory(item.category) ? item.category : 'General',
      estimatedPomodoros: clampNumber(item.estimatedPomodoros, 1, 24, 1),
      completedPomodoros: clampNumber(item.completedPomodoros, 0, 999, 0),
      isCompleted: typeof item.isCompleted === 'boolean' ? item.isCompleted : false,
      createdAt:
        typeof item.createdAt === 'number' && Number.isFinite(item.createdAt)
          ? item.createdAt
          : Date.now(),
    });
  }
  return tasks;
}

function sanitizeMetrics(raw: unknown): SessionMetrics {
  const today = getTodayDateKey();
  if (!isRecord(raw) || raw.dateKey !== today) {
    return {
      dateKey: today,
      completedFocusBlocks: 0,
      totalFocusMinutes: 0,
    };
  }
  return {
    dateKey: today,
    completedFocusBlocks: clampNumber(raw.completedFocusBlocks, 0, 999, 0),
    totalFocusMinutes: clampNumber(raw.totalFocusMinutes, 0, 99999, 0),
  };
}

function isTimerPhase(value: unknown): value is TimerPhase {
  return value === 'focus' || value === 'shortBreak' || value === 'longBreak';
}

function isTimerStatus(value: unknown): value is TimerStatus {
  return value === 'idle' || value === 'running' || value === 'paused';
}

function sanitizeTimer(raw: unknown, settings: TimerSettings): TimerSnapshot {
  const defaultMs = settings.focusMinutes * 60_000;
  if (!isRecord(raw)) {
    return {
      phase: 'focus',
      status: 'idle',
      completedCycleCount: 0,
      remainingMs: defaultMs,
      targetEndTime: null,
      totalDurationMs: defaultMs,
      sessionStartedAt: null,
    };
  }

  const phase: TimerPhase = isTimerPhase(raw.phase) ? raw.phase : 'focus';
  const status: TimerStatus = isTimerStatus(raw.status) ? raw.status : 'idle';
  const phaseDefaultMs =
    phase === 'focus'
      ? settings.focusMinutes * 60_000
      : phase === 'shortBreak'
        ? settings.shortBreakMinutes * 60_000
        : settings.longBreakMinutes * 60_000;

  const totalDurationMs =
    typeof raw.totalDurationMs === 'number' && raw.totalDurationMs > 0
      ? raw.totalDurationMs
      : phaseDefaultMs;

  const targetEndTime =
    typeof raw.targetEndTime === 'number' && Number.isFinite(raw.targetEndTime)
      ? raw.targetEndTime
      : null;

  const sessionStartedAt =
    typeof raw.sessionStartedAt === 'number' && Number.isFinite(raw.sessionStartedAt)
      ? raw.sessionStartedAt
      : null;

  let remainingMs =
    typeof raw.remainingMs === 'number' && Number.isFinite(raw.remainingMs)
      ? Math.max(0, raw.remainingMs)
      : phaseDefaultMs;

  if (status === 'running' && targetEndTime !== null) {
    remainingMs = Math.max(0, targetEndTime - Date.now());
  }

  return {
    phase,
    status,
    completedCycleCount: clampNumber(raw.completedCycleCount, 0, 999, 0),
    remainingMs,
    targetEndTime: status === 'running' ? targetEndTime : null,
    totalDurationMs,
    sessionStartedAt,
  };
}

export class LocalStorageAdapter extends StorageAdapter {
  private readonly storageKey: string;

  constructor(storageKey: string = STORAGE_KEY) {
    super();
    this.storageKey = storageKey;
  }

  load(): AppPersistedState {
    try {
      const serialized = window.localStorage.getItem(this.storageKey);
      if (!serialized) {
        return createDefaultState();
      }
      const parsed: unknown = JSON.parse(serialized);
      if (!isRecord(parsed)) {
        return createDefaultState();
      }

      const settings = sanitizeSettings(parsed.settings);
      const tasks = sanitizeTasks(parsed.tasks);
      const activeTaskId =
        typeof parsed.activeTaskId === 'string' &&
        tasks.some((task) => task.id === parsed.activeTaskId)
          ? parsed.activeTaskId
          : null;

      return {
        version: CURRENT_SCHEMA_VERSION,
        settings,
        tasks,
        activeTaskId,
        metrics: sanitizeMetrics(parsed.metrics),
        timer: sanitizeTimer(parsed.timer, settings),
        sessionLogs: sanitizeSessionLogs(parsed.sessionLogs),
      };
    } catch {
      return createDefaultState();
    }
  }

  save(state: AppPersistedState): void {
    try {
      const payload: AppPersistedState = {
        ...state,
        version: CURRENT_SCHEMA_VERSION,
      };
      window.localStorage.setItem(this.storageKey, JSON.stringify(payload));
    } catch {
      // Ignore storage quota or private browsing write errors gracefully
    }
  }

  clear(): void {
    try {
      window.localStorage.removeItem(this.storageKey);
    } catch {
      // Ignore storage removal errors
    }
  }
}