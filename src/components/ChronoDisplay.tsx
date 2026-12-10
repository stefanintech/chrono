import React, { useEffect, useRef, useState } from 'react';
import { formatTimeParts } from '../hooks/usePomodoroApp';
import { TaskItem, TimerPhase, TimerSettings, TimerSnapshot } from '../types/domain';
import { DigitRoller } from './DigitRoller';
import { PauseIcon, PlayIcon, ResetIcon, SkipIcon } from './Icons';

interface ChronoDisplayProps {
  timer: TimerSnapshot;
  settings: TimerSettings;
  activeTask: TaskItem | null;
  completedTodayCount: number;
  onToggleStartPause: () => void;
  onReset: () => void;
  onSkip: () => void;
  onSelectPhase: (phase: TimerPhase) => void;
}

const PHASE_META: Record<TimerPhase, { label: string; modeTag: string }> = {
  focus: {
    label: 'Focus',
    modeTag: 'FOCUS',
  },
  shortBreak: {
    label: 'Short Break',
    modeTag: 'SHORT BREAK',
  },
  longBreak: {
    label: 'Long Break',
    modeTag: 'LONG BREAK',
  },
};

export const ChronoDisplay: React.FC<ChronoDisplayProps> = ({
  timer,
  settings,
  activeTask,
  completedTodayCount,
  onToggleStartPause,
  onReset,
  onSkip,
  onSelectPhase,
}) => {
  const [isCelebrating, setIsCelebrating] = useState(false);
  const prevCompletedRef = useRef<number>(completedTodayCount);

  useEffect(() => {
    if (completedTodayCount > prevCompletedRef.current) {
      setIsCelebrating(true);
      const id = window.setTimeout(() => setIsCelebrating(false), 950);
      prevCompletedRef.current = completedTodayCount;
      return () => window.clearTimeout(id);
    }
    prevCompletedRef.current = completedTodayCount;
  }, [completedTodayCount]);

  const { minutes, seconds } = formatTimeParts(timer.remainingMs);
  const meta = PHASE_META[timer.phase];

  const totalMs = Math.max(1, timer.totalDurationMs);
  const elapsedRatio = isCelebrating
    ? 1
    : Math.min(1, Math.max(0, 1 - timer.remainingMs / totalMs));

  const size = 360;
  const center = size / 2;
  const arcRadius = 152;
  const circumference = 2 * Math.PI * arcRadius;
  const strokeOffset = circumference * (1 - elapsedRatio);

  const cycleTotal = settings.longBreakInterval;
  const cyclePosition = timer.completedCycleCount % cycleTotal;

  return (
    <section className="chrono-stage" aria-label="Focus Chronometer">
      <div className="chrono-hero-stack">
        {/* Mode Selector */}
        <div className="phase-rail" role="tablist" aria-label="Timer Phases">
          {(['focus', 'shortBreak', 'longBreak'] as const).map((phaseKey) => {
            const isActive = timer.phase === phaseKey;
            return (
              <button
                key={phaseKey}
                type="button"
                role="tab"
                aria-selected={isActive}
                className={`phase-pill ${isActive ? 'phase-pill-active' : ''}`}
                onClick={() => onSelectPhase(phaseKey)}
              >
                {PHASE_META[phaseKey].label}
              </button>
            );
          })}
        </div>

        {/* Hero Circular Dial */}
        <div
          className={`gauge-container ${
            timer.status === 'running' ? 'gauge-running' : ''
          } ${isCelebrating ? 'gauge-celebrating' : ''}`}
        >
          <svg
            className="orbital-svg"
            viewBox={`0 0 ${size} ${size}`}
            aria-hidden="true"
          >
            {/* Subtle outer calibration ring */}
            <circle
              className="gauge-outer-hairline"
              cx={center}
              cy={center}
              r={arcRadius + 14}
            />

            {/* Smooth track ring */}
            <circle
              className="gauge-track"
              cx={center}
              cy={center}
              r={arcRadius}
            />

            {/* Completion celebration wave */}
            {isCelebrating && (
              <circle
                className="gauge-complete-wave"
                cx={center}
                cy={center}
                r={arcRadius}
              />
            )}

            {/* Smooth progress ring with mode glow */}
            <circle
              className="gauge-arc"
              cx={center}
              cy={center}
              r={arcRadius}
              strokeDasharray={circumference}
              strokeDashoffset={strokeOffset}
              transform={`rotate(-90 ${center} ${center})`}
            />
          </svg>

          <div className="gauge-core">
            <span className="telemetry-tag">{meta.modeTag}</span>

            <DigitRoller minutes={minutes} seconds={seconds} />

            {/* Cycle Stage Bars */}
            <div
              className="stage-bars"
              title={`Block ${cyclePosition + 1} of ${cycleTotal}`}
            >
              {Array.from({ length: cycleTotal }).map((_, idx) => {
                const isDone = idx < cyclePosition;
                const isCurrent = idx === cyclePosition && timer.phase === 'focus';
                return (
                  <span
                    key={idx}
                    className={`stage-bar ${isDone ? 'stage-done' : ''} ${
                      isCurrent ? 'stage-current' : ''
                    }`}
                  />
                );
              })}
              <span className="stage-label tabular-nums">
                {cyclePosition + (timer.phase === 'focus' ? 1 : 0)}/{cycleTotal}
              </span>
            </div>
          </div>
        </div>

        {/* Active Task Card directly under the timer */}
        <div className={`active-task-card ${activeTask ? 'active-task-bound' : ''}`}>
          <span className="active-task-dot" aria-hidden="true" />
          {activeTask ? (
            <>
              <span className="active-task-name">{activeTask.title}</span>
              <span className="active-task-tag">{activeTask.category}</span>
              <span className="active-task-progress tabular-nums">
                {activeTask.completedPomodoros}/{activeTask.estimatedPomodoros}
              </span>
            </>
          ) : (
            <span className="active-task-empty">
              No active objective selected
            </span>
          )}
        </div>

        {/* Controls directly under the timer */}
        <div className="flight-controls">
          <button
            type="button"
            className="ctrl-btn ctrl-primary"
            onClick={onToggleStartPause}
          >
            {timer.status === 'running' ? <PauseIcon size={14} /> : <PlayIcon size={14} />}
            <span>{timer.status === 'running' ? 'Pause' : 'Start'}</span>
            <kbd className="hint-key">Space</kbd>
          </button>

          <button
            type="button"
            className="ctrl-btn"
            onClick={onReset}
            title="Reset current phase (R)"
          >
            <ResetIcon size={14} />
            <span>Reset</span>
            <kbd className="hint-key">R</kbd>
          </button>

          <button
            type="button"
            className="ctrl-btn"
            onClick={onSkip}
            title="Skip to next phase (S)"
          >
            <SkipIcon size={14} />
            <span>Skip</span>
            <kbd className="hint-key">S</kbd>
          </button>
        </div>
      </div>
    </section>
  );
};