import { TimerPhase, TimerSettings, TimerSnapshot } from '../types/domain';

export interface FocusSessionEvent {
  startedAt: string;
  completedAt: string;
  durationMinutes: number;
  status: 'completed' | 'partial';
}

export interface EngineCallbacks {
  onPhaseComplete?: (completedPhase: TimerPhase, nextPhase: TimerPhase) => void;
  onFocusComplete?: (event: FocusSessionEvent) => void;
  onFocusPartial?: (event: FocusSessionEvent) => void;
}

export type EngineListener = (snapshot: TimerSnapshot) => void;

export function getPhaseDurationMs(phase: TimerPhase, settings: TimerSettings): number {
  switch (phase) {
    case 'focus':
      return settings.focusMinutes * 60_000;
    case 'shortBreak':
      return settings.shortBreakMinutes * 60_000;
    case 'longBreak':
      return settings.longBreakMinutes * 60_000;
  }
}

export class PomodoroEngine {
  private snapshot: TimerSnapshot;
  private settings: TimerSettings;
  private callbacks: EngineCallbacks;
  private listeners: Set<EngineListener> = new Set();
  private intervalId: number | null = null;
  private boundVisibilityHandler: () => void;

  constructor(
    initialSnapshot: TimerSnapshot,
    initialSettings: TimerSettings,
    callbacks: EngineCallbacks = {}
  ) {
    this.settings = { ...initialSettings };
    this.snapshot = { ...initialSnapshot };
    this.callbacks = callbacks;

    this.boundVisibilityHandler = () => {
      if (document.visibilityState === 'visible') {
        this.sync();
      }
    };
    document.addEventListener('visibilitychange', this.boundVisibilityHandler);

    if (this.snapshot.status === 'running') {
      this.sync();
      if (this.snapshot.status === 'running') {
        this.startTickLoop();
      }
    }
  }

  subscribe(listener: EngineListener): () => void {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => {
      this.listeners.delete(listener);
    };
  }

  getSnapshot(): TimerSnapshot {
    return { ...this.snapshot };
  }

  updateSettings(nextSettings: TimerSettings): void {
    this.settings = { ...nextSettings };

    if (this.snapshot.status === 'idle') {
      const durationMs = getPhaseDurationMs(this.snapshot.phase, this.settings);
      this.snapshot = {
        ...this.snapshot,
        remainingMs: durationMs,
        totalDurationMs: durationMs,
        targetEndTime: null,
        sessionStartedAt: null,
      };
      this.emit();
    }
  }

  start(): void {
    if (this.snapshot.status === 'running') return;

    const now = Date.now();
    const remaining =
      this.snapshot.remainingMs > 0
        ? this.snapshot.remainingMs
        : getPhaseDurationMs(this.snapshot.phase, this.settings);

    const sessionStartedAt =
      this.snapshot.status === 'paused' && this.snapshot.sessionStartedAt
        ? this.snapshot.sessionStartedAt
        : now;

    this.snapshot = {
      ...this.snapshot,
      status: 'running',
      remainingMs: remaining,
      targetEndTime: now + remaining,
      sessionStartedAt,
    };

    this.startTickLoop();
    this.emit();
  }

  pause(): void {
    if (this.snapshot.status !== 'running') return;

    const remaining =
      this.snapshot.targetEndTime !== null
        ? Math.max(0, this.snapshot.targetEndTime - Date.now())
        : this.snapshot.remainingMs;

    this.stopTickLoop();
    this.snapshot = {
      ...this.snapshot,
      status: 'paused',
      remainingMs: remaining,
      targetEndTime: null,
    };
    this.emit();
  }

  toggleStartPause(): void {
    if (this.snapshot.status === 'running') {
      this.pause();
    } else {
      this.start();
    }
  }

  reset(): void {
    this.maybeEmitPartialFocusLog();
    this.stopTickLoop();
    const durationMs = getPhaseDurationMs(this.snapshot.phase, this.settings);
    this.snapshot = {
      ...this.snapshot,
      status: 'idle',
      remainingMs: durationMs,
      totalDurationMs: durationMs,
      targetEndTime: null,
      sessionStartedAt: null,
    };
    this.emit();
  }

  skipPhase(): void {
    this.maybeEmitPartialFocusLog();
    this.stopTickLoop();
    const currentPhase = this.snapshot.phase;
    const nextPhase: TimerPhase = currentPhase === 'focus' ? 'shortBreak' : 'focus';
    const nextDurationMs = getPhaseDurationMs(nextPhase, this.settings);

    this.snapshot = {
      ...this.snapshot,
      phase: nextPhase,
      status: 'idle',
      remainingMs: nextDurationMs,
      totalDurationMs: nextDurationMs,
      targetEndTime: null,
      sessionStartedAt: null,
    };
    this.emit();
  }

  selectPhase(phase: TimerPhase): void {
    if (phase !== this.snapshot.phase) {
      this.maybeEmitPartialFocusLog();
    }
    this.stopTickLoop();
    const durationMs = getPhaseDurationMs(phase, this.settings);
    this.snapshot = {
      ...this.snapshot,
      phase,
      status: 'idle',
      remainingMs: durationMs,
      totalDurationMs: durationMs,
      targetEndTime: null,
      sessionStartedAt: null,
    };
    this.emit();
  }

  sync(): void {
    if (this.snapshot.status !== 'running' || this.snapshot.targetEndTime === null) {
      return;
    }

    const delta = this.snapshot.targetEndTime - Date.now();
    if (delta <= 0) {
      this.completeCurrentPhase();
      return;
    }

    if (delta !== this.snapshot.remainingMs) {
      this.snapshot = {
        ...this.snapshot,
        remainingMs: delta,
      };
      this.emit();
    }
  }

  private maybeEmitPartialFocusLog(): void {
    if (!this.settings.logPartialSessions || this.snapshot.phase !== 'focus') {
      return;
    }

    const now = Date.now();
    const currentRemaining =
      this.snapshot.status === 'running' && this.snapshot.targetEndTime !== null
        ? Math.max(0, this.snapshot.targetEndTime - now)
        : this.snapshot.remainingMs;

    const elapsedMs = Math.max(0, this.snapshot.totalDurationMs - currentRemaining);
    if (elapsedMs < 60_000) {
      return;
    }

    const durationMinutes = Math.floor(elapsedMs / 60_000);
    const startedMs = this.snapshot.sessionStartedAt ?? now - elapsedMs;

    this.callbacks.onFocusPartial?.({
      startedAt: new Date(startedMs).toISOString(),
      completedAt: new Date(now).toISOString(),
      durationMinutes,
      status: 'partial',
    });
  }

  private completeCurrentPhase(): void {
    this.stopTickLoop();

    const now = Date.now();
    const completedPhase = this.snapshot.phase;
    let nextCompletedCycles = this.snapshot.completedCycleCount;
    let nextPhase: TimerPhase = 'focus';

    if (completedPhase === 'focus') {
      nextCompletedCycles += 1;
      const isLongBreakDue = nextCompletedCycles % this.settings.longBreakInterval === 0;
      nextPhase = isLongBreakDue ? 'longBreak' : 'shortBreak';

      const completedAtMs = this.snapshot.targetEndTime ?? now;
      const startedAtMs =
        this.snapshot.sessionStartedAt ??
        completedAtMs - this.snapshot.totalDurationMs;

      this.callbacks.onFocusComplete?.({
        startedAt: new Date(startedAtMs).toISOString(),
        completedAt: new Date(completedAtMs).toISOString(),
        durationMinutes: Math.max(1, Math.round(this.snapshot.totalDurationMs / 60_000)),
        status: 'completed',
      });
    } else {
      nextPhase = 'focus';
    }

    const nextDurationMs = getPhaseDurationMs(nextPhase, this.settings);
    const shouldAutoStart =
      nextPhase === 'focus'
        ? this.settings.autoStartFocus
        : this.settings.autoStartBreaks;

    this.snapshot = {
      phase: nextPhase,
      status: shouldAutoStart ? 'running' : 'idle',
      completedCycleCount: nextCompletedCycles,
      remainingMs: nextDurationMs,
      totalDurationMs: nextDurationMs,
      targetEndTime: shouldAutoStart ? now + nextDurationMs : null,
      sessionStartedAt: shouldAutoStart ? now : null,
    };

    if (shouldAutoStart) {
      this.startTickLoop();
    }

    this.emit();
    this.callbacks.onPhaseComplete?.(completedPhase, nextPhase);
  }

  private startTickLoop(): void {
    this.stopTickLoop();
    this.intervalId = window.setInterval(() => {
      this.sync();
    }, 150);
  }

  private stopTickLoop(): void {
    if (this.intervalId !== null) {
      window.clearInterval(this.intervalId);
      this.intervalId = null;
    }
  }

  private emit(): void {
    const copy = this.getSnapshot();
    for (const listener of this.listeners) {
      listener(copy);
    }
  }

  destroy(): void {
    this.stopTickLoop();
    document.removeEventListener('visibilitychange', this.boundVisibilityHandler);
    this.listeners.clear();
  }
}