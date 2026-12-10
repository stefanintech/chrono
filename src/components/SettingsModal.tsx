import React, { FormEvent, useEffect, useRef, useState } from 'react';
import { ImportLogsResult } from '../services/telemetry/metricsAggregation';
import { TimerSettings } from '../types/domain';
import { CloseIcon } from './Icons';

interface SettingsModalProps {
  isOpen: boolean;
  settings: TimerSettings;
  totalLogsCount: number;
  onSave: (partial: Partial<TimerSettings>) => void;
  onTestAudio: () => void;
  onExportJson: () => void;
  onImportJson: (rawJson: string) => ImportLogsResult;
  onSeedDemoTelemetry: () => number;
  onClearTelemetryLogs: () => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  settings,
  totalLogsCount,
  onSave,
  onTestAudio,
  onExportJson,
  onImportJson,
  onSeedDemoTelemetry,
  onClearTelemetryLogs,
  onClose,
}) => {
  const [focusMinutes, setFocusMinutes] = useState(settings.focusMinutes);
  const [shortBreakMinutes, setShortBreakMinutes] = useState(settings.shortBreakMinutes);
  const [longBreakMinutes, setLongBreakMinutes] = useState(settings.longBreakMinutes);
  const [longBreakInterval, setLongBreakInterval] = useState(settings.longBreakInterval);
  const [autoStartBreaks, setAutoStartBreaks] = useState(settings.autoStartBreaks);
  const [autoStartFocus, setAutoStartFocus] = useState(settings.autoStartFocus);
  const [logPartialSessions, setLogPartialSessions] = useState(
    settings.logPartialSessions
  );
  const [dataStatus, setDataStatus] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setFocusMinutes(settings.focusMinutes);
      setShortBreakMinutes(settings.shortBreakMinutes);
      setLongBreakMinutes(settings.longBreakMinutes);
      setLongBreakInterval(settings.longBreakInterval);
      setAutoStartBreaks(settings.autoStartBreaks);
      setAutoStartFocus(settings.autoStartFocus);
      setLogPartialSessions(settings.logPartialSessions);
      setDataStatus(null);
    }
  }, [isOpen, settings]);

  if (!isOpen) return null;

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    onSave({
      focusMinutes: Math.max(1, Math.min(120, Number(focusMinutes) || 25)),
      shortBreakMinutes: Math.max(1, Math.min(60, Number(shortBreakMinutes) || 5)),
      longBreakMinutes: Math.max(1, Math.min(90, Number(longBreakMinutes) || 15)),
      longBreakInterval: Math.max(2, Math.min(8, Number(longBreakInterval) || 4)),
      autoStartBreaks,
      autoStartFocus,
      logPartialSessions,
    });
    onClose();
  };

  const handleImportFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const result = onImportJson(text);
      setDataStatus(
        result.ok
          ? `Imported ${result.importedCount} telemetry records.`
          : result.error
      );
    } catch {
      setDataStatus('Failed to read selected JSON file.');
    } finally {
      event.target.value = '';
    }
  };

  const handleSeedDemo = () => {
    const seeded = onSeedDemoTelemetry();
    setDataStatus(`Seeded ${seeded} demo logs across 14 days.`);
  };

  const handleClearLogs = () => {
    onClearTelemetryLogs();
    setDataStatus('All telemetry logs cleared.');
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-sheet">
        <div className="modal-head">
          <h2 id="settings-modal-title" className="modal-title">
            Calibration
          </h2>
          <button
            type="button"
            className="icon-close-btn"
            onClick={onClose}
            aria-label="Close settings"
          >
            <CloseIcon size={14} />
          </button>
        </div>

        <form className="modal-form" onSubmit={handleSubmit}>
          <div className="modal-grid">
            <label className="field-group">
              <span>Focus (min)</span>
              <input
                type="number"
                min={1}
                max={120}
                className="sheet-input tabular-nums"
                value={focusMinutes}
                onChange={(e) => setFocusMinutes(Number(e.target.value))}
              />
            </label>

            <label className="field-group">
              <span>Short break (min)</span>
              <input
                type="number"
                min={1}
                max={60}
                className="sheet-input tabular-nums"
                value={shortBreakMinutes}
                onChange={(e) => setShortBreakMinutes(Number(e.target.value))}
              />
            </label>

            <label className="field-group">
              <span>Long break (min)</span>
              <input
                type="number"
                min={1}
                max={90}
                className="sheet-input tabular-nums"
                value={longBreakMinutes}
                onChange={(e) => setLongBreakMinutes(Number(e.target.value))}
              />
            </label>

            <label className="field-group">
              <span>Blocks per cycle</span>
              <input
                type="number"
                min={2}
                max={8}
                className="sheet-input tabular-nums"
                value={longBreakInterval}
                onChange={(e) => setLongBreakInterval(Number(e.target.value))}
              />
            </label>
          </div>

          <div className="toggle-list">
            <label className="toggle-row">
              <input
                type="checkbox"
                checked={autoStartBreaks}
                onChange={(e) => setAutoStartBreaks(e.target.checked)}
              />
              <span>Auto-start break after focus</span>
            </label>

            <label className="toggle-row">
              <input
                type="checkbox"
                checked={autoStartFocus}
                onChange={(e) => setAutoStartFocus(e.target.checked)}
              />
              <span>Auto-start focus after break</span>
            </label>

            <label className="toggle-row">
              <input
                type="checkbox"
                checked={logPartialSessions}
                onChange={(e) => setLogPartialSessions(e.target.checked)}
              />
              <span>Log partial focus blocks (&ge; 1 min) on reset or skip</span>
            </label>
          </div>

          <div className="data-section">
            <div className="data-section-head">
              <span>Telemetry Data ({totalLogsCount} logs)</span>
            </div>

            <div className="data-actions">
              <button type="button" className="sheet-btn" onClick={onExportJson}>
                Export JSON
              </button>
              <button
                type="button"
                className="sheet-btn"
                onClick={() => fileInputRef.current?.click()}
              >
                Import JSON
              </button>
              <button
                type="button"
                className="sheet-btn sheet-btn-accent"
                onClick={handleSeedDemo}
              >
                Seed Demo Telemetry
              </button>
              <button
                type="button"
                className="sheet-btn sheet-btn-danger"
                onClick={handleClearLogs}
                disabled={totalLogsCount === 0}
              >
                Clear logs
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                className="sr-only-input"
                onChange={handleImportFile}
                aria-label="Import telemetry JSON"
              />
            </div>

            {dataStatus && <p className="data-status-note">{dataStatus}</p>}
          </div>

          <div className="modal-foot">
            <button type="button" className="sheet-btn" onClick={onTestAudio}>
              Test chime
            </button>
            <div className="modal-foot-right">
              <button type="button" className="ctrl-btn" onClick={onClose}>
                Cancel
              </button>
              <button type="submit" className="ctrl-btn ctrl-primary">
                Save
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};