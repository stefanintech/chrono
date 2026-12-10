import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FocusSessionEvent, PomodoroEngine } from '../engine/PomodoroEngine';
import { RetroSynthAudio } from '../services/audio/RetroSynthAudio';
import {
  getTodayDateKey,
  LocalStorageAdapter,
  StorageAdapter,
} from '../services/storage/StorageAdapter';
import {
  computeTodayReadout,
  generateDemoTelemetryLogs,
  ImportLogsResult,
  mergeSessionLogs,
  parseImportedTelemetryJson,
  serializeTelemetryExport,
} from '../services/telemetry/metricsAggregation';
import {
  AppPersistedState,
  SessionLog,
  SessionMetrics,
  TaskCategory,
  TaskItem,
  TimerPhase,
  TimerSettings,
  TimerSnapshot,
} from '../types/domain';

function generateUniqueId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

export function formatTimeParts(remainingMs: number): {
  minutes: string;
  seconds: string;
  formatted: string;
} {
  const totalSeconds = Math.max(0, Math.ceil(remainingMs / 1000));
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  const minutes = String(mins).padStart(2, '0');
  const seconds = String(secs).padStart(2, '0');
  return {
    minutes,
    seconds,
    formatted: `${minutes}:${seconds}`,
  };
}

export interface UsePomodoroAppResult {
  timer: TimerSnapshot;
  settings: TimerSettings;
  tasks: TaskItem[];
  activeTaskId: string | null;
  activeTask: TaskItem | null;
  metrics: SessionMetrics;
  sessionLogs: SessionLog[];
  toggleStartPause: () => void;
  resetTimer: () => void;
  skipPhase: () => void;
  selectPhase: (phase: TimerPhase) => void;
  updateSettings: (partial: Partial<TimerSettings>) => void;
  toggleMute: () => void;
  toggleCrt: () => void;
  testAudioCue: () => void;
  addTask: (title: string, category: TaskCategory, estimatedPomodoros: number) => void;
  setActiveTask: (taskId: string) => void;
  toggleTaskCompleted: (taskId: string) => void;
  deleteTask: (taskId: string) => void;
  clearCompletedTasks: () => void;
  exportTelemetryJson: () => void;
  importTelemetryJson: (rawJson: string) => ImportLogsResult;
  seedDemoTelemetry: () => number;
  clearTelemetryLogs: () => void;
}

export function usePomodoroApp(
  storageOverride?: StorageAdapter
): UsePomodoroAppResult {
  const storageRef = useRef<StorageAdapter>(storageOverride ?? new LocalStorageAdapter());
  const initialStateRef = useRef<AppPersistedState | null>(null);
  if (!initialStateRef.current) {
    initialStateRef.current = storageRef.current.load();
  }
  const initial = initialStateRef.current;

  const [settings, setSettings] = useState<TimerSettings>(initial.settings);
  const [tasks, setTasks] = useState<TaskItem[]>(initial.tasks);
  const [activeTaskId, setActiveTaskId] = useState<string | null>(initial.activeTaskId);
  const [metrics, setMetrics] = useState<SessionMetrics>(initial.metrics);
  const [timer, setTimer] = useState<TimerSnapshot>(initial.timer);
  const [sessionLogs, setSessionLogs] = useState<SessionLog[]>(initial.sessionLogs);

  const audioRef = useRef<RetroSynthAudio>(new RetroSynthAudio(initial.settings.muted));
  const settingsRef = useRef<TimerSettings>(settings);
  const activeTaskIdRef = useRef<string | null>(activeTaskId);
  const tasksRef = useRef<TaskItem[]>(tasks);

  settingsRef.current = settings;
  activeTaskIdRef.current = activeTaskId;
  tasksRef.current = tasks;

  const appendSessionLog = useCallback((event: FocusSessionEvent) => {
    const targetId = activeTaskIdRef.current;
    const boundTask = targetId
      ? tasksRef.current.find((t) => t.id === targetId) ?? null
      : null;

    const record: SessionLog = Object.freeze({
      id: generateUniqueId('log'),
      taskId: boundTask ? boundTask.id : null,
      taskTitle: boundTask ? boundTask.title : 'Unbound Focus Session',
      tag: boundTask ? boundTask.category : 'Untagged',
      durationMinutes: event.durationMinutes,
      startedAt: event.startedAt,
      completedAt: event.completedAt,
      status: event.status,
    });

    setSessionLogs((prev) => [...prev, record]);
  }, []);

  const handleFocusComplete = useCallback(
    (event: FocusSessionEvent) => {
      const targetId = activeTaskIdRef.current;

      if (targetId) {
        setTasks((prev) =>
          prev.map((task) =>
            task.id === targetId
              ? { ...task, completedPomodoros: task.completedPomodoros + 1 }
              : task
          )
        );
      }

      appendSessionLog(event);

      setMetrics((prev) => {
        const today = getTodayDateKey();
        const base =
          prev.dateKey === today
            ? prev
            : { dateKey: today, completedFocusBlocks: 0, totalFocusMinutes: 0 };
        return {
          dateKey: today,
          completedFocusBlocks: base.completedFocusBlocks + 1,
          totalFocusMinutes: base.totalFocusMinutes + event.durationMinutes,
        };
      });
    },
    [appendSessionLog]
  );

  const handleFocusPartial = useCallback(
    (event: FocusSessionEvent) => {
      appendSessionLog(event);
      setMetrics((prev) => {
        const today = getTodayDateKey();
        const base =
          prev.dateKey === today
            ? prev
            : { dateKey: today, completedFocusBlocks: 0, totalFocusMinutes: 0 };
        return {
          dateKey: today,
          completedFocusBlocks: base.completedFocusBlocks,
          totalFocusMinutes: base.totalFocusMinutes + event.durationMinutes,
        };
      });
    },
    [appendSessionLog]
  );

  const handlePhaseComplete = useCallback((completedPhase: TimerPhase) => {
    audioRef.current.play(
      completedPhase === 'focus' ? 'focusComplete' : 'breakComplete'
    );
  }, []);

  const engineRef = useRef<PomodoroEngine | null>(null);
  if (!engineRef.current) {
    engineRef.current = new PomodoroEngine(initial.timer, initial.settings, {
      onFocusComplete: handleFocusComplete,
      onFocusPartial: handleFocusPartial,
      onPhaseComplete: handlePhaseComplete,
    });
  }

  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;

    const unsubscribe = engine.subscribe((nextSnapshot) => {
      setTimer(nextSnapshot);
    });

    return () => {
      unsubscribe();
      engine.destroy();
      audioRef.current.dispose();
    };
  }, []);

  useEffect(() => {
    audioRef.current.setMuted(settings.muted);
    engineRef.current?.updateSettings(settings);
  }, [settings]);

  useEffect(() => {
    if (sessionLogs.length === 0) return;
    const today = getTodayDateKey();
    const readout = computeTodayReadout(sessionLogs);
    setMetrics((prev) => {
      if (
        prev.dateKey === today &&
        prev.completedFocusBlocks === readout.completedPomodoros &&
        prev.totalFocusMinutes === readout.totalMinutes
      ) {
        return prev;
      }
      return {
        dateKey: today,
        completedFocusBlocks: Math.max(
          prev.dateKey === today ? prev.completedFocusBlocks : 0,
          readout.completedPomodoros
        ),
        totalFocusMinutes: Math.max(
          prev.dateKey === today ? prev.totalFocusMinutes : 0,
          readout.totalMinutes
        ),
      };
    });
  }, [sessionLogs]);

  useEffect(() => {
    storageRef.current.save({
      version: 1,
      settings,
      tasks,
      activeTaskId,
      metrics,
      timer,
      sessionLogs,
    });
  }, [settings, tasks, activeTaskId, metrics, timer, sessionLogs]);

  useEffect(() => {
    const { formatted } = formatTimeParts(timer.remainingMs);
    const phaseLabel =
      timer.phase === 'focus'
        ? 'Focus'
        : timer.phase === 'shortBreak'
          ? 'Short Break'
          : 'Long Break';
    const stateTag = timer.status === 'running' ? '' : ` (${timer.status})`;
    document.title = `${formatted} - ${phaseLabel}${stateTag} | CHRONO`;
  }, [timer.remainingMs, timer.phase, timer.status]);

  const toggleStartPause = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const wasRunning = engine.getSnapshot().status === 'running';
    engine.toggleStartPause();
    audioRef.current.play(wasRunning ? 'pause' : 'start');
  }, []);

  const resetTimer = useCallback(() => {
    engineRef.current?.reset();
    audioRef.current.play('reset');
  }, []);

  const skipPhase = useCallback(() => {
    engineRef.current?.skipPhase();
    audioRef.current.play('click');
  }, []);

  const selectPhase = useCallback((phase: TimerPhase) => {
    engineRef.current?.selectPhase(phase);
    audioRef.current.play('click');
  }, []);

  const updateSettings = useCallback((partial: Partial<TimerSettings>) => {
    setSettings((prev) => ({ ...prev, ...partial }));
  }, []);

  const toggleMute = useCallback(() => {
    setSettings((prev) => {
      const nextMuted = !prev.muted;
      audioRef.current.setMuted(nextMuted);
      if (!nextMuted) {
        audioRef.current.play('click', true);
      }
      return { ...prev, muted: nextMuted };
    });
  }, []);

  const toggleCrt = useCallback(() => {
    audioRef.current.play('click');
    setSettings((prev) => ({ ...prev, crtEnabled: !prev.crtEnabled }));
  }, []);

  const testAudioCue = useCallback(() => {
    audioRef.current.play('focusComplete', true);
  }, []);

  const addTask = useCallback(
    (title: string, category: TaskCategory, estimatedPomodoros: number) => {
      const trimmed = title.trim();
      if (!trimmed) return;

      const newTask: TaskItem = {
        id: generateUniqueId('task'),
        title: trimmed,
        category,
        estimatedPomodoros: Math.max(1, Math.min(24, Math.round(estimatedPomodoros))),
        completedPomodoros: 0,
        isCompleted: false,
        createdAt: Date.now(),
      };

      setTasks((prev) => [newTask, ...prev]);
      setActiveTaskId((prevActive) => prevActive ?? newTask.id);
      audioRef.current.play('click');
    },
    []
  );

  const setActiveTask = useCallback((taskId: string) => {
    setActiveTaskId(taskId);
    audioRef.current.play('click');
  }, []);

  const toggleTaskCompleted = useCallback((taskId: string) => {
    setTasks((prev) =>
      prev.map((task) =>
        task.id === taskId ? { ...task, isCompleted: !task.isCompleted } : task
      )
    );
    audioRef.current.play('click');
  }, []);

  const deleteTask = useCallback((taskId: string) => {
    setTasks((prev) => {
      const filtered = prev.filter((t) => t.id !== taskId);
      setActiveTaskId((currentActive) => {
        if (currentActive !== taskId) return currentActive;
        const nextIncomplete = filtered.find((t) => !t.isCompleted) ?? filtered[0];
        return nextIncomplete ? nextIncomplete.id : null;
      });
      return filtered;
    });
    audioRef.current.play('click');
  }, []);

  const clearCompletedTasks = useCallback(() => {
    setTasks((prev) => {
      const remaining = prev.filter((t) => !t.isCompleted);
      setActiveTaskId((currentActive) => {
        if (currentActive && remaining.some((t) => t.id === currentActive)) {
          return currentActive;
        }
        return remaining[0]?.id ?? null;
      });
      return remaining;
    });
    audioRef.current.play('click');
  }, []);

  const exportTelemetryJson = useCallback(() => {
    const content = serializeTelemetryExport(sessionLogs);
    const blob = new Blob([content], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `chrono-telemetry-${getTodayDateKey()}.json`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    audioRef.current.play('click');
  }, [sessionLogs]);

  const importTelemetryJson = useCallback((rawJson: string): ImportLogsResult => {
    const result = parseImportedTelemetryJson(rawJson);
    if (!result.ok) {
      return result;
    }
    setSessionLogs((prev) => mergeSessionLogs(prev, result.logs));
    audioRef.current.play('start');
    return result;
  }, []);

  const seedDemoTelemetry = useCallback((): number => {
    const demoLogs = generateDemoTelemetryLogs();
    setSessionLogs((prev) => mergeSessionLogs(prev, demoLogs));
    audioRef.current.play('focusComplete');
    return demoLogs.length;
  }, []);

  const clearTelemetryLogs = useCallback(() => {
    setSessionLogs([]);
    setMetrics({
      dateKey: getTodayDateKey(),
      completedFocusBlocks: 0,
      totalFocusMinutes: 0,
    });
    audioRef.current.play('reset');
  }, []);

  const activeTask = useMemo(
    () => tasks.find((t) => t.id === activeTaskId) ?? null,
    [tasks, activeTaskId]
  );

  return {
    timer,
    settings,
    tasks,
    activeTaskId,
    activeTask,
    metrics,
    sessionLogs,
    toggleStartPause,
    resetTimer,
    skipPhase,
    selectPhase,
    updateSettings,
    toggleMute,
    toggleCrt,
    testAudioCue,
    addTask,
    setActiveTask,
    toggleTaskCompleted,
    deleteTask,
    clearCompletedTasks,
    exportTelemetryJson,
    importTelemetryJson,
    seedDemoTelemetry,
    clearTelemetryLogs,
  };
}