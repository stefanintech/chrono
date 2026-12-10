import React, { FormEvent, useState } from 'react';
import { SessionLog, TASK_CATEGORIES, TaskCategory, TaskItem } from '../types/domain';
import { CheckIcon, CloseIcon, PlusIcon } from './Icons';

interface TaskQueuePanelProps {
  tasks: TaskItem[];
  activeTaskId: string | null;
  cursorTaskId: string | null;
  todayCompletedLogs: readonly SessionLog[];
  inputRef: React.RefObject<HTMLInputElement | null>;
  onAddTask: (title: string, category: TaskCategory, estimatedPomodoros: number) => void;
  onSelectActiveTask: (taskId: string) => void;
  onSetCursorTask: (taskId: string | null) => void;
  onToggleTaskCompleted: (taskId: string) => void;
  onDeleteTask: (taskId: string) => void;
  onClearCompleted: () => void;
}

function formatClockTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

export const TaskQueuePanel: React.FC<TaskQueuePanelProps> = ({
  tasks,
  activeTaskId,
  cursorTaskId,
  todayCompletedLogs,
  inputRef,
  onAddTask,
  onSelectActiveTask,
  onSetCursorTask,
  onToggleTaskCompleted,
  onDeleteTask,
  onClearCompleted,
}) => {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<TaskCategory>('Coding');
  const [estimate, setEstimate] = useState<number>(2);

  const openCount = tasks.filter((t) => !t.isCompleted).length;
  const completedCount = tasks.length - openCount;
  const recentTodayLogs = [...todayCompletedLogs].reverse();

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!title.trim()) return;
    onAddTask(title, category, estimate);
    setTitle('');
    setEstimate(2);
  };

  return (
    <section className="queue-view" aria-label="Task Queue">
      {/* Command Composer */}
      <form className="command-composer" onSubmit={handleSubmit}>
        <div className="command-input-wrap">
          <input
            ref={inputRef}
            type="text"
            className="command-input"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Add an objective... (N)"
            aria-label="New task title"
            maxLength={120}
          />
          <button
            type="submit"
            className="command-submit"
            disabled={!title.trim()}
            aria-label="Queue task"
          >
            <PlusIcon size={14} />
            <span>Add</span>
          </button>
        </div>

        <div className="command-meta">
          <div className="tag-selector" role="group" aria-label="Task category">
            {TASK_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                className={`tag-option ${category === cat ? 'tag-option-active' : ''}`}
                onClick={() => setCategory(cat)}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="est-control" aria-label="Estimated Pomodoros">
            <span className="est-label">Est</span>
            <button
              type="button"
              className="est-btn"
              onClick={() => setEstimate((prev) => Math.max(1, prev - 1))}
              aria-label="Decrease estimate"
            >
              -
            </button>
            <span className="est-val tabular-nums">{estimate}</span>
            <button
              type="button"
              className="est-btn"
              onClick={() => setEstimate((prev) => Math.min(16, prev + 1))}
              aria-label="Increase estimate"
            >
              +
            </button>
          </div>
        </div>
      </form>

      {/* Queue Subheader */}
      <div className="list-toolbar">
        <span className="list-summary tabular-nums">
          {openCount} open {'\u00B7'} {tasks.length} total
        </span>
        {completedCount > 0 && (
          <button
            type="button"
            className="text-action-btn"
            onClick={onClearCompleted}
          >
            Clear completed
          </button>
        )}
      </div>

      {/* Scrollable Queue + Empty State + Today Section */}
      <div className="queue-scroll">
        {tasks.length > 0 && (
          <div className="task-rows" role="list">
            {tasks.map((task) => {
              const isTarget = task.id === activeTaskId;
              const isCursor = task.id === cursorTaskId;
              const progressPct = Math.min(
                100,
                Math.round((task.completedPomodoros / task.estimatedPomodoros) * 100)
              );

              return (
                <div
                  key={task.id}
                  role="listitem"
                  className={`task-row ${isTarget ? 'task-row-target' : ''} ${
                    isCursor ? 'task-row-cursor' : ''
                  } ${task.isCompleted ? 'task-row-done' : ''}`}
                  onMouseEnter={() => onSetCursorTask(task.id)}
                >
                  <button
                    type="button"
                    className={`row-check ${task.isCompleted ? 'row-checked' : ''}`}
                    onClick={() => onToggleTaskCompleted(task.id)}
                    aria-label={
                      task.isCompleted ? `Reopen ${task.title}` : `Complete ${task.title}`
                    }
                    title="Toggle complete (D)"
                  >
                    {task.isCompleted && <CheckIcon size={11} />}
                  </button>

                  <button
                    type="button"
                    data-task-row-action="true"
                    className="row-body"
                    onClick={() => onSelectActiveTask(task.id)}
                    title="Bind as active objective (Enter)"
                  >
                    <div className="row-main">
                      <span className="row-title">{task.title}</span>
                    </div>

                    <div className="row-sub">
                      <span className={`cat-dot cat-${task.category.toLowerCase()}`} />
                      <span className="row-cat">{task.category}</span>
                      <span className="row-ratio tabular-nums">
                        {task.completedPomodoros}/{task.estimatedPomodoros}
                      </span>
                      <span className="row-track" aria-hidden="true">
                        <span
                          className="row-fill"
                          style={{ width: `${progressPct}%` }}
                        />
                      </span>
                    </div>
                  </button>

                  <button
                    type="button"
                    className="row-delete"
                    onClick={() => onDeleteTask(task.id)}
                    aria-label={`Delete ${task.title}`}
                    title="Delete task (Del)"
                  >
                    <CloseIcon size={12} />
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {openCount === 0 && (
          <div className="empty-state">
            <p className="empty-title">Nothing queued. Press N to add an objective.</p>
          </div>
        )}

        {/* Today's Finished Focus Blocks */}
        <div className="today-section" aria-label="Focus blocks finished today">
          <div className="today-section-head">
            <span className="today-section-title">Today</span>
            <span className="today-section-count tabular-nums">
              {recentTodayLogs.length}{' '}
              {recentTodayLogs.length === 1 ? 'block' : 'blocks'}
            </span>
          </div>

          {recentTodayLogs.length === 0 ? (
            <p className="today-empty">No focus blocks finished today yet.</p>
          ) : (
            <ul className="today-log-list">
              {recentTodayLogs.map((log) => (
                <li key={log.id} className="today-log-card">
                  <span className="today-log-check" aria-hidden="true">
                    <CheckIcon size={10} />
                  </span>
                  <span className="today-log-task">{log.taskTitle}</span>
                  <span className="today-log-meta tabular-nums">
                    {log.durationMinutes}m {'\u00B7'} {formatClockTime(log.completedAt)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
};