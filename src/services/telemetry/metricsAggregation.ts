import { SessionLog, SessionTag, TASK_CATEGORIES } from '../../types/domain';
import { getTodayDateKey, sanitizeSessionLogRecord } from '../storage/StorageAdapter';

export interface TodayReadout {
  totalMinutes: number;
  completedPomodoros: number;
  partialSessions: number;
  currentStreakDays: number;
}

export interface DailyActivityPoint {
  dateKey: string;
  shortLabel: string;
  fullLabel: string;
  minutes: number;
  completedCount: number;
}

export interface TagBreakdownEntry {
  tag: SessionTag;
  minutes: number;
  sessions: number;
  percentage: number;
}

export interface HourlyHeatmapCell {
  hour: number;
  hourLabel: string;
  sessions: number;
  minutes: number;
  intensity: number;
}

export interface TelemetryExportEnvelope {
  app: 'NEON.CHRONO';
  version: number;
  exportedAt: string;
  logs: SessionLog[];
}

export type ImportLogsResult =
  | { ok: true; logs: SessionLog[]; importedCount: number }
  | { ok: false; error: string };

function shiftDateDays(base: Date, deltaDays: number): Date {
  const copy = new Date(base.getFullYear(), base.getMonth(), base.getDate());
  copy.setDate(copy.getDate() + deltaDays);
  return copy;
}

function getLogLocalDateKey(log: SessionLog): string | null {
  const timestamp = Date.parse(log.completedAt);
  if (!Number.isFinite(timestamp)) return null;
  return getTodayDateKey(new Date(timestamp));
}

export function computeTodayReadout(
  logs: readonly SessionLog[],
  now: Date = new Date()
): TodayReadout {
  const todayKey = getTodayDateKey(now);
  let totalMinutes = 0;
  let completedPomodoros = 0;
  let partialSessions = 0;

  const activeCompletedDates = new Set<string>();

  for (const log of logs) {
    const dateKey = getLogLocalDateKey(log);
    if (!dateKey) continue;

    if (log.status !== 'partial') {
      activeCompletedDates.add(dateKey);
    }

    if (dateKey === todayKey) {
      totalMinutes += log.durationMinutes;
      if (log.status === 'partial') {
        partialSessions += 1;
      } else {
        completedPomodoros += 1;
      }
    }
  }

  let currentStreakDays = 0;
  let cursorDate = activeCompletedDates.has(todayKey)
    ? now
    : shiftDateDays(now, -1);

  while (activeCompletedDates.has(getTodayDateKey(cursorDate))) {
    currentStreakDays += 1;
    cursorDate = shiftDateDays(cursorDate, -1);
  }

  return {
    totalMinutes,
    completedPomodoros,
    partialSessions,
    currentStreakDays,
  };
}

export function computeDailyActivity(
  logs: readonly SessionLog[],
  days: 7 | 30,
  now: Date = new Date()
): DailyActivityPoint[] {
  const byDate = new Map<string, { minutes: number; completedCount: number }>();

  for (const log of logs) {
    const dateKey = getLogLocalDateKey(log);
    if (!dateKey) continue;
    const current = byDate.get(dateKey) ?? { minutes: 0, completedCount: 0 };
    current.minutes += log.durationMinutes;
    if (log.status !== 'partial') {
      current.completedCount += 1;
    }
    byDate.set(dateKey, current);
  }

  const weekdayFormatter = new Intl.DateTimeFormat('en-US', { weekday: 'short' });
  const monthDayFormatter = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
  });

  const points: DailyActivityPoint[] = [];
  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const date = shiftDateDays(now, -offset);
    const dateKey = getTodayDateKey(date);
    const stats = byDate.get(dateKey) ?? { minutes: 0, completedCount: 0 };

    const shortLabel =
      days === 7
        ? weekdayFormatter.format(date).toUpperCase()
        : `${String(date.getMonth() + 1).padStart(2, '0')}/${String(
            date.getDate()
          ).padStart(2, '0')}`;

    points.push({
      dateKey,
      shortLabel,
      fullLabel: monthDayFormatter.format(date).toUpperCase(),
      minutes: stats.minutes,
      completedCount: stats.completedCount,
    });
  }

  return points;
}

export function computeTagBreakdown(
  logs: readonly SessionLog[],
  windowDays: 7 | 30 | 'all' = 30,
  now: Date = new Date()
): TagBreakdownEntry[] {
  const cutoffMs =
    windowDays === 'all'
      ? Number.NEGATIVE_INFINITY
      : shiftDateDays(now, -(windowDays - 1)).getTime();

  const buckets = new Map<SessionTag, { minutes: number; sessions: number }>();
  let totalMinutes = 0;

  for (const log of logs) {
    const completedMs = Date.parse(log.completedAt);
    if (!Number.isFinite(completedMs) || completedMs < cutoffMs) continue;

    const current = buckets.get(log.tag) ?? { minutes: 0, sessions: 0 };
    current.minutes += log.durationMinutes;
    current.sessions += 1;
    buckets.set(log.tag, current);
    totalMinutes += log.durationMinutes;
  }

  const entries: TagBreakdownEntry[] = [];
  for (const [tag, stats] of buckets.entries()) {
    entries.push({
      tag,
      minutes: stats.minutes,
      sessions: stats.sessions,
      percentage:
        totalMinutes > 0 ? Math.round((stats.minutes / totalMinutes) * 100) : 0,
    });
  }

  return entries.sort((a, b) => b.minutes - a.minutes);
}

export function computeHourlyHeatmap(
  logs: readonly SessionLog[]
): HourlyHeatmapCell[] {
  const hours = Array.from({ length: 24 }, (_, hour) => ({
    hour,
    hourLabel: String(hour).padStart(2, '0'),
    sessions: 0,
    minutes: 0,
    intensity: 0,
  }));

  for (const log of logs) {
    const startMs = Date.parse(log.startedAt);
    if (!Number.isFinite(startMs)) continue;
    const localHour = new Date(startMs).getHours();
    hours[localHour].sessions += 1;
    hours[localHour].minutes += log.durationMinutes;
  }

  const maxMinutes = Math.max(0, ...hours.map((h) => h.minutes));
  if (maxMinutes > 0) {
    for (const cell of hours) {
      cell.intensity = cell.minutes / maxMinutes;
    }
  }

  return hours;
}

export function serializeTelemetryExport(logs: readonly SessionLog[]): string {
  const payload: TelemetryExportEnvelope = {
    app: 'NEON.CHRONO',
    version: 1,
    exportedAt: new Date().toISOString(),
    logs: [...logs],
  };
  return JSON.stringify(payload, null, 2);
}

export function parseImportedTelemetryJson(rawText: string): ImportLogsResult {
  try {
    const parsed: unknown = JSON.parse(rawText);
    let candidateArray: unknown[] | null = null;

    if (Array.isArray(parsed)) {
      candidateArray = parsed;
    } else if (
      typeof parsed === 'object' &&
      parsed !== null &&
      'logs' in parsed &&
      Array.isArray((parsed as { logs: unknown }).logs)
    ) {
      candidateArray = (parsed as { logs: unknown[] }).logs;
    }

    if (!candidateArray) {
      return {
        ok: false,
        error: 'Invalid JSON format. Expected { logs: SessionLog[] } or SessionLog[].',
      };
    }

    const validLogs: SessionLog[] = [];
    for (const item of candidateArray) {
      const sanitized = sanitizeSessionLogRecord(item);
      if (sanitized) {
        validLogs.push(sanitized);
      }
    }

    if (candidateArray.length > 0 && validLogs.length === 0) {
      return {
        ok: false,
        error: 'No valid SessionLog records found in imported JSON.',
      };
    }

    return {
      ok: true,
      logs: validLogs,
      importedCount: validLogs.length,
    };
  } catch {
    return {
      ok: false,
      error: 'Unable to parse JSON file. Verify syntax and retry.',
    };
  }
}

export function mergeSessionLogs(
  existing: readonly SessionLog[],
  incoming: readonly SessionLog[]
): SessionLog[] {
  const byId = new Map<string, SessionLog>();
  for (const log of existing) {
    byId.set(log.id, log);
  }
  for (const log of incoming) {
    byId.set(log.id, log);
  }
  return Array.from(byId.values()).sort(
    (a, b) => Date.parse(a.completedAt) - Date.parse(b.completedAt)
  );
}

const DEMO_TASK_TEMPLATES: readonly { title: string; tag: (typeof TASK_CATEGORIES)[number] }[] = [
  { title: 'Refactor Pomodoro state machine', tag: 'Coding' },
  { title: 'Build SVG spectrum telemetry', tag: 'Coding' },
  { title: 'Web Audio synth patch tuning', tag: 'Coding' },
  { title: 'Distributed systems lecture notes', tag: 'Study' },
  { title: 'TypeScript type-level patterns', tag: 'Study' },
  { title: 'Architecture RFC & changelog', tag: 'Writing' },
  { title: 'Release notes & onboarding guide', tag: 'Writing' },
  { title: 'Tauri bundle & CI pipeline', tag: 'Ops' },
  { title: 'Daily backlog triage', tag: 'General' },
];

const DEMO_PEAK_HOURS = [9, 10, 11, 14, 15, 16, 20, 21];

export function generateDemoTelemetryLogs(now: Date = new Date()): SessionLog[] {
  const logs: SessionLog[] = [];

  for (let daysAgo = 13; daysAgo >= 0; daysAgo -= 1) {
    const dayDate = shiftDateDays(now, -daysAgo);
    const dateKey = getTodayDateKey(dayDate);

    const sessionCount = daysAgo === 0 ? 3 : 2 + ((daysAgo * 3 + 1) % 5);

    for (let idx = 0; idx < sessionCount; idx += 1) {
      const template =
        DEMO_TASK_TEMPLATES[(daysAgo * 5 + idx * 2) % DEMO_TASK_TEMPLATES.length];
      const peakHour = DEMO_PEAK_HOURS[(daysAgo + idx * 2) % DEMO_PEAK_HOURS.length];

      const clampedHour =
        daysAgo === 0 ? Math.min(peakHour, Math.max(0, now.getHours() - 1)) : peakHour;
      const startMinute = (idx * 17) % 30;
      const durationMinutes = idx % 4 === 3 ? 50 : 25;

      const started = new Date(
        dayDate.getFullYear(),
        dayDate.getMonth(),
        dayDate.getDate(),
        clampedHour,
        startMinute,
        0
      );
      const completed = new Date(started.getTime() + durationMinutes * 60_000);

      logs.push({
        id: `demo_${dateKey}_${idx}`,
        taskId: `demo_task_${(daysAgo + idx) % DEMO_TASK_TEMPLATES.length}`,
        taskTitle: template.title,
        tag: template.tag,
        durationMinutes,
        startedAt: started.toISOString(),
        completedAt: completed.toISOString(),
        status: 'completed',
      });
    }
  }

  return logs.sort((a, b) => Date.parse(a.completedAt) - Date.parse(b.completedAt));
}