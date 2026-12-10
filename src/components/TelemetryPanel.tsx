import React, { useMemo, useRef, useState } from 'react';
import {
  computeDailyActivity,
  computeHourlyHeatmap,
  computeTagBreakdown,
  computeTodayReadout,
  ImportLogsResult,
} from '../services/telemetry/metricsAggregation';
import { SessionLog, SessionTag } from '../types/domain';

interface TelemetryPanelProps {
  logs: readonly SessionLog[];
  todayBlocks: number;
  todayMinutes: number;
  onExportJson: () => void;
  onImportJson: (rawJson: string) => ImportLogsResult;
  onOpenSettings: () => void;
}

const TAG_COLOR_CLASS: Record<SessionTag, string> = {
  Coding: 'bar-coding',
  Study: 'bar-study',
  Writing: 'bar-writing',
  Ops: 'bar-ops',
  General: 'bar-general',
  Untagged: 'bar-untagged',
};

function getHeatTierClass(intensity: number): string {
  if (intensity <= 0) return 'heat-0';
  if (intensity < 0.25) return 'heat-1';
  if (intensity < 0.5) return 'heat-2';
  if (intensity < 0.8) return 'heat-3';
  return 'heat-4';
}

export const TelemetryPanel: React.FC<TelemetryPanelProps> = ({
  logs,
  todayBlocks,
  todayMinutes,
  onExportJson,
  onImportJson,
  onOpenSettings,
}) => {
  const [rangeDays, setRangeDays] = useState<7 | 30>(7);
  const [hoveredDayIndex, setHoveredDayIndex] = useState<number | null>(null);
  const [hoveredHour, setHoveredHour] = useState<number | null>(null);
  const [importFeedback, setImportFeedback] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const today = useMemo(() => computeTodayReadout(logs), [logs]);
  const activity = useMemo(
    () => computeDailyActivity(logs, rangeDays),
    [logs, rangeDays]
  );
  const tagBreakdown = useMemo(
    () => computeTagBreakdown(logs, rangeDays),
    [logs, rangeDays]
  );
  const hourlyCells = useMemo(() => computeHourlyHeatmap(logs), [logs]);

  const maxMinutes = useMemo(() => {
    const rawMax = Math.max(0, ...activity.map((point) => point.minutes));
    if (rawMax <= 30) return 30;
    return Math.ceil(rawMax / 30) * 30;
  }, [activity]);

  const inspectedDay =
    hoveredDayIndex !== null
      ? activity[hoveredDayIndex] ?? null
      : activity[activity.length - 1] ?? null;

  const inspectedHourCell =
    hoveredHour !== null ? hourlyCells[hoveredHour] ?? null : null;

  const svgWidth = 520;
  const svgHeight = 136;
  const padLeft = 32;
  const padRight = 8;
  const padTop = 12;
  const padBottom = 22;
  const plotWidth = svgWidth - padLeft - padRight;
  const plotHeight = svgHeight - padTop - padBottom;
  const slotWidth = plotWidth / Math.max(1, activity.length);
  const barWidth = Math.max(5, Math.min(30, slotWidth * 0.52));

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const result = onImportJson(text);
      if (result.ok) {
        setImportFeedback(`Imported ${result.importedCount} logs`);
      } else {
        setImportFeedback(result.error);
      }
    } catch {
      setImportFeedback('Failed to read file');
    } finally {
      event.target.value = '';
    }
  };

  return (
    <section className="telemetry-view" aria-label="Focus Telemetry">
      {/* Today Summary Strip (matches HeaderDeck & Queue Today section) */}
      <div className="readout-strip">
        <div className="readout-cell">
          <span className="readout-k">Deep work today</span>
          <span className="readout-v tabular-nums">
            {todayMinutes}
            <small>m</small>
          </span>
        </div>
        <div className="readout-cell">
          <span className="readout-k">Completed</span>
          <span className="readout-v tabular-nums">
            {todayBlocks}
            <small>blk</small>
          </span>
        </div>
        <div className="readout-cell">
          <span className="readout-k">Streak</span>
          <span className="readout-v readout-v-accent tabular-nums">
            {today.currentStreakDays}
            <small>d</small>
          </span>
        </div>
      </div>

      {/* 7D / 30D Activity Chart */}
      <div className="telemetry-section">
        <div className="section-head">
          <div className="section-title-group">
            <h3 className="section-title">Activity</h3>
            {inspectedDay && (
              <span className="inspector-pill tabular-nums">
                {inspectedDay.fullLabel} {'\u00B7'} {inspectedDay.minutes}m ({inspectedDay.completedCount})
              </span>
            )}
          </div>

          <div className="seg-switch" role="group" aria-label="Chart range">
            <button
              type="button"
              className={`seg-btn ${rangeDays === 7 ? 'seg-btn-active' : ''}`}
              onClick={() => {
                setRangeDays(7);
                setHoveredDayIndex(null);
              }}
            >
              7D
            </button>
            <button
              type="button"
              className={`seg-btn ${rangeDays === 30 ? 'seg-btn-active' : ''}`}
              onClick={() => {
                setRangeDays(30);
                setHoveredDayIndex(null);
              }}
            >
              30D
            </button>
          </div>
        </div>

        <div className="chart-frame">
          <svg
            className="chart-svg"
            viewBox={`0 0 ${svgWidth} ${svgHeight}`}
            role="img"
            aria-label={`${rangeDays}-day focus minutes chart`}
          >
            <defs>
              <linearGradient id="telemetryBarGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#22D3EE" stopOpacity="0.9" />
                <stop offset="100%" stopColor="#22D3EE" stopOpacity="0.18" />
              </linearGradient>
            </defs>

            {[1, 0.5, 0].map((ratio) => {
              const y = padTop + plotHeight * (1 - ratio);
              const labelVal = Math.round(maxMinutes * ratio);
              return (
                <g key={ratio}>
                  <line
                    x1={padLeft}
                    y1={y}
                    x2={svgWidth - padRight}
                    y2={y}
                    className="chart-grid-line"
                  />
                  <text
                    x={padLeft - 6}
                    y={y + 3}
                    textAnchor="end"
                    className="chart-axis-text tabular-nums"
                  >
                    {labelVal}
                  </text>
                </g>
              );
            })}

            {activity.map((point, index) => {
              const barHeight =
                point.minutes > 0
                  ? Math.max(3, (point.minutes / maxMinutes) * plotHeight)
                  : 0;
              const xCenter = padLeft + slotWidth * index + slotWidth / 2;
              const xLeft = xCenter - barWidth / 2;
              const yTop = padTop + plotHeight - barHeight;
              const isSelected = hoveredDayIndex === index;
              const showTickLabel =
                rangeDays === 7 ||
                index === 0 ||
                index === activity.length - 1 ||
                index % 6 === 0;

              return (
                <g
                  key={point.dateKey}
                  className="chart-bar-group"
                  tabIndex={0}
                  onMouseEnter={() => setHoveredDayIndex(index)}
                  onMouseLeave={() => setHoveredDayIndex(null)}
                  onFocus={() => setHoveredDayIndex(index)}
                  onBlur={() => setHoveredDayIndex(null)}
                >
                  <rect
                    x={padLeft + slotWidth * index}
                    y={padTop}
                    width={slotWidth}
                    height={plotHeight}
                    fill="transparent"
                  />

                  {barHeight === 0 ? (
                    <rect
                      x={xLeft}
                      y={padTop + plotHeight - 1.5}
                      width={barWidth}
                      height={1.5}
                      rx={1}
                      className="chart-bar-empty"
                    />
                  ) : (
                    <>
                      <rect
                        x={xLeft}
                        y={yTop}
                        width={barWidth}
                        height={barHeight}
                        rx={2}
                        fill="url(#telemetryBarGrad)"
                        className={`chart-bar ${isSelected ? 'chart-bar-active' : ''}`}
                      />
                      <rect
                        x={xLeft}
                        y={yTop}
                        width={barWidth}
                        height={2}
                        rx={1}
                        fill="#67E8F9"
                      />
                    </>
                  )}

                  {showTickLabel && (
                    <text
                      x={xCenter}
                      y={svgHeight - 5}
                      textAnchor="middle"
                      className="chart-axis-text tabular-nums"
                    >
                      {point.shortLabel}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* Tag Breakdown */}
      <div className="telemetry-section">
        <div className="section-head">
          <h3 className="section-title">Distribution ({rangeDays}D)</h3>
          <span className="section-sub tabular-nums">{logs.length} logs</span>
        </div>

        {tagBreakdown.length === 0 ? (
          <p className="telemetry-placeholder">
            Complete a focus block or seed demo data in Config to inspect trends.
          </p>
        ) : (
          <div className="tag-bars">
            {tagBreakdown.map((entry) => (
              <div key={entry.tag} className="tag-bar-item">
                <div className="tag-bar-top">
                  <span className="tag-bar-label">{entry.tag}</span>
                  <span className="tag-bar-val tabular-nums">
                    {entry.minutes}m {'\u00B7'} {entry.percentage}%
                  </span>
                </div>
                <div className="tag-track" aria-hidden="true">
                  <div
                    className={`tag-fill ${TAG_COLOR_CLASS[entry.tag]}`}
                    style={{ width: `${Math.max(3, entry.percentage)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 24-Hour Heatmap Strip */}
      <div className="telemetry-section">
        <div className="section-head">
          <h3 className="section-title">Peak hours</h3>
          <span className="inspector-pill tabular-nums">
            {inspectedHourCell
              ? `${inspectedHourCell.hourLabel}:00 - ${inspectedHourCell.sessions} sessions (${inspectedHourCell.minutes}m)`
              : 'All-time 24h'}
          </span>
        </div>

        <div className="hour-strip" role="group" aria-label="24-hour focus heatmap">
          {hourlyCells.map((cell) => (
            <button
              key={cell.hour}
              type="button"
              className={`hour-cell ${getHeatTierClass(cell.intensity)}`}
              onMouseEnter={() => setHoveredHour(cell.hour)}
              onMouseLeave={() => setHoveredHour(null)}
              onFocus={() => setHoveredHour(cell.hour)}
              onBlur={() => setHoveredHour(null)}
              aria-label={`${cell.hourLabel}:00 - ${cell.sessions} sessions, ${cell.minutes} minutes`}
              title={`${cell.hourLabel}:00 - ${cell.sessions} sessions (${cell.minutes}m)`}
            >
              <span className="hour-label tabular-nums">{cell.hourLabel}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Data Portability */}
      <div className="telemetry-actions-row">
        <div className="portability-group">
          <button type="button" className="text-action-btn" onClick={onExportJson}>
            Export JSON
          </button>
          <button
            type="button"
            className="text-action-btn"
            onClick={() => fileInputRef.current?.click()}
          >
            Import JSON
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            className="sr-only-input"
            onChange={handleFileChange}
            aria-label="Import telemetry JSON file"
          />
        </div>

        {importFeedback ? (
          <span className="feedback-text">{importFeedback}</span>
        ) : (
          <button type="button" className="text-action-btn" onClick={onOpenSettings}>
            Calibration
          </button>
        )}
      </div>
    </section>
  );
};