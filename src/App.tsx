import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChronoDisplay } from './components/ChronoDisplay';
import { HeaderDeck } from './components/HeaderDeck';
import { SettingsModal } from './components/SettingsModal';
import { ShortcutFooter } from './components/ShortcutFooter';
import { TaskQueuePanel } from './components/TaskQueuePanel';
import { TelemetryPanel } from './components/TelemetryPanel';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts';
import { usePomodoroApp } from './hooks/usePomodoroApp';
import { SessionLog, TimerPhase } from './types/domain';

type RightDeckTab = 'queue' | 'telemetry';

const PHASE_CLASS: Record<TimerPhase, string> = {
  focus: 'mode-focus',
  shortBreak: 'mode-short-break',
  longBreak: 'mode-long-break',
};

function getLocalDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getTodayCompletedLogs(logs: readonly SessionLog[]): SessionLog[] {
  const todayKey = getLocalDateKey(new Date());
  return logs.filter((log) => {
    if (log.status === 'partial') return false;
    const timestamp = Date.parse(log.completedAt);
    if (!Number.isFinite(timestamp)) return false;
    return getLocalDateKey(new Date(timestamp)) === todayKey;
  });
}

export const App: React.FC = () => {
  const {
    timer,
    settings,
    tasks,
    activeTaskId,
    activeTask,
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
  } = usePomodoroApp();

  const [rightTab, setRightTab] = useState<RightDeckTab>('queue');
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [cursorTaskId, setCursorTaskId] = useState<string | null>(activeTaskId);
  const taskInputRef = useRef<HTMLInputElement | null>(null);

  const todayCompletedLogs = useMemo(
    () => getTodayCompletedLogs(sessionLogs),
    [sessionLogs]
  );

  const todayBlocks = todayCompletedLogs.length;
  const todayDeepWorkMinutes = useMemo(
    () =>
      todayCompletedLogs.reduce((sum, log) => sum + log.durationMinutes, 0),
    [todayCompletedLogs]
  );

  useEffect(() => {
    if (cursorTaskId && !tasks.some((t) => t.id === cursorTaskId)) {
      setCursorTaskId(activeTaskId ?? tasks[0]?.id ?? null);
    } else if (!cursorTaskId && tasks.length > 0) {
      setCursorTaskId(activeTaskId ?? tasks[0].id);
    }
  }, [tasks, activeTaskId, cursorTaskId]);

  const handleFocusNewTaskInput = () => {
    setRightTab('queue');
    window.requestAnimationFrame(() => {
      taskInputRef.current?.focus();
    });
  };

  useKeyboardShortcuts({
    isSettingsOpen,
    activeRightTab: rightTab,
    tasks,
    cursorTaskId,
    setCursorTaskId,
    onToggleStartPause: toggleStartPause,
    onReset: resetTimer,
    onSkip: skipPhase,
    onToggleMute: toggleMute,
    onToggleCrt: toggleCrt,
    onToggleTelemetryTab: () =>
      setRightTab((prev) => (prev === 'queue' ? 'telemetry' : 'queue')),
    onToggleSettings: () => setIsSettingsOpen((prev) => !prev),
    onCloseSettings: () => setIsSettingsOpen(false),
    onFocusNewTaskInput: handleFocusNewTaskInput,
    onSelectActiveTask: setActiveTask,
    onToggleTaskDone: toggleTaskCompleted,
    onDeleteTask: deleteTask,
  });

  return (
    <div
      className={`mission-shell ${PHASE_CLASS[timer.phase]} ${
        settings.crtEnabled ? 'hud-grid-on' : ''
      }`}
    >
      {/* Smooth crossfading subtle mode tints */}
      <div className="ambient-layer ambient-focus" aria-hidden="true" />
      <div className="ambient-layer ambient-short-break" aria-hidden="true" />
      <div className="ambient-layer ambient-long-break" aria-hidden="true" />

      <HeaderDeck
        status={timer.status}
        todayBlocks={todayBlocks}
        todayMinutes={todayDeepWorkMinutes}
        settings={settings}
        onToggleCrt={toggleCrt}
        onToggleMute={toggleMute}
        onOpenSettings={() => setIsSettingsOpen(true)}
      />

      <main className="mission-grid">
        <ChronoDisplay
          timer={timer}
          settings={settings}
          activeTask={activeTask}
          completedTodayCount={todayBlocks}
          onToggleStartPause={toggleStartPause}
          onReset={resetTimer}
          onSkip={skipPhase}
          onSelectPhase={selectPhase}
        />

        <div className="ops-column">
          <div className="ops-tabs" role="tablist" aria-label="Operations panel">
            <button
              type="button"
              role="tab"
              aria-selected={rightTab === 'queue'}
              className={`ops-tab ${rightTab === 'queue' ? 'ops-tab-active' : ''}`}
              onClick={() => setRightTab('queue')}
            >
              <span>Queue</span>
              <span className="ops-count tabular-nums">{tasks.length}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={rightTab === 'telemetry'}
              className={`ops-tab ${rightTab === 'telemetry' ? 'ops-tab-active' : ''}`}
              onClick={() => setRightTab('telemetry')}
            >
              <span>Telemetry</span>
              <kbd className="hint-key">T</kbd>
            </button>
          </div>

          <div className="ops-body">
            {rightTab === 'queue' ? (
              <TaskQueuePanel
                tasks={tasks}
                activeTaskId={activeTaskId}
                cursorTaskId={cursorTaskId}
                todayCompletedLogs={todayCompletedLogs}
                inputRef={taskInputRef}
                onAddTask={addTask}
                onSelectActiveTask={setActiveTask}
                onSetCursorTask={setCursorTaskId}
                onToggleTaskCompleted={toggleTaskCompleted}
                onDeleteTask={deleteTask}
                onClearCompleted={clearCompletedTasks}
              />
            ) : (
              <TelemetryPanel
                logs={sessionLogs}
                todayBlocks={todayBlocks}
                todayMinutes={todayDeepWorkMinutes}
                onExportJson={exportTelemetryJson}
                onImportJson={importTelemetryJson}
                onOpenSettings={() => setIsSettingsOpen(true)}
              />
            )}
          </div>
        </div>
      </main>

      <ShortcutFooter />

      <SettingsModal
        isOpen={isSettingsOpen}
        settings={settings}
        totalLogsCount={sessionLogs.length}
        onSave={updateSettings}
        onTestAudio={testAudioCue}
        onExportJson={exportTelemetryJson}
        onImportJson={importTelemetryJson}
        onSeedDemoTelemetry={seedDemoTelemetry}
        onClearTelemetryLogs={clearTelemetryLogs}
        onClose={() => setIsSettingsOpen(false)}
      />
    </div>
  );
};

export default App;