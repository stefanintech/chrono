import { useEffect } from 'react';
import { TaskItem } from '../types/domain';

interface ShortcutHandlers {
  isSettingsOpen: boolean;
  activeRightTab: 'queue' | 'telemetry';
  tasks: TaskItem[];
  cursorTaskId: string | null;
  setCursorTaskId: (id: string | null) => void;
  onToggleStartPause: () => void;
  onReset: () => void;
  onSkip: () => void;
  onToggleMute: () => void;
  onToggleCrt: () => void;
  onToggleTelemetryTab: () => void;
  onToggleSettings: () => void;
  onCloseSettings: () => void;
  onFocusNewTaskInput: () => void;
  onSelectActiveTask: (id: string) => void;
  onToggleTaskDone: (id: string) => void;
  onDeleteTask: (id: string) => void;
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
    return true;
  }
  return target.isContentEditable;
}

export function useKeyboardShortcuts(handlers: ShortcutHandlers): void {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;

      if (event.key === 'Escape') {
        if (handlers.isSettingsOpen) {
          event.preventDefault();
          handlers.onCloseSettings();
          return;
        }
        if (document.activeElement instanceof HTMLElement) {
          document.activeElement.blur();
        }
        return;
      }

      if (handlers.isSettingsOpen) {
        return;
      }

      if (isEditableElement(event.target)) {
        return;
      }

      const key = event.key.toLowerCase();

      if (event.code === 'Space') {
        event.preventDefault();
        handlers.onToggleStartPause();
        return;
      }

      if (key === 'r') {
        event.preventDefault();
        handlers.onReset();
        return;
      }

      if (key === 's') {
        event.preventDefault();
        handlers.onSkip();
        return;
      }

      if (key === 'm') {
        event.preventDefault();
        handlers.onToggleMute();
        return;
      }

      if (key === 'c') {
        event.preventDefault();
        handlers.onToggleCrt();
        return;
      }

      if (key === 't') {
        event.preventDefault();
        handlers.onToggleTelemetryTab();
        return;
      }

      if (event.key === ',') {
        event.preventDefault();
        handlers.onToggleSettings();
        return;
      }

      if (key === 'n' || event.key === '/') {
        event.preventDefault();
        handlers.onFocusNewTaskInput();
        return;
      }

      if (handlers.activeRightTab !== 'queue' || handlers.tasks.length === 0) return;

      const currentIndex = handlers.tasks.findIndex(
        (t) => t.id === handlers.cursorTaskId
      );

      if (event.key === 'ArrowDown' || key === 'j') {
        event.preventDefault();
        const nextIdx =
          currentIndex === -1
            ? 0
            : Math.min(handlers.tasks.length - 1, currentIndex + 1);
        handlers.setCursorTaskId(handlers.tasks[nextIdx].id);
        return;
      }

      if (event.key === 'ArrowUp' || key === 'k') {
        event.preventDefault();
        const prevIdx =
          currentIndex === -1 ? 0 : Math.max(0, currentIndex - 1);
        handlers.setCursorTaskId(handlers.tasks[prevIdx].id);
        return;
      }

      if (event.key === 'Enter' && currentIndex !== -1) {
        if (
          document.activeElement instanceof HTMLButtonElement &&
          document.activeElement.dataset.taskRowAction !== 'true'
        ) {
          return;
        }
        event.preventDefault();
        handlers.onSelectActiveTask(handlers.tasks[currentIndex].id);
        return;
      }

      if (key === 'd' && currentIndex !== -1) {
        event.preventDefault();
        handlers.onToggleTaskDone(handlers.tasks[currentIndex].id);
        return;
      }

      if (
        (event.key === 'Backspace' || event.key === 'Delete') &&
        currentIndex !== -1
      ) {
        event.preventDefault();
        handlers.onDeleteTask(handlers.tasks[currentIndex].id);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handlers]);
}