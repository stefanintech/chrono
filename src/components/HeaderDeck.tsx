import React, { useEffect, useRef, useState } from 'react';
import { TimerSettings, TimerStatus } from '../types/domain';
import { GridIcon, OrbitMark, SlidersIcon, VolumeOffIcon, VolumeOnIcon } from './Icons';

interface HeaderDeckProps {
  status: TimerStatus;
  todayBlocks: number;
  todayMinutes: number;
  settings: TimerSettings;
  onToggleCrt: () => void;
  onToggleMute: () => void;
  onOpenSettings: () => void;
}

export const HeaderDeck: React.FC<HeaderDeckProps> = ({
  status,
  todayBlocks,
  todayMinutes,
  settings,
  onToggleCrt,
  onToggleMute,
  onOpenSettings,
}) => {
  const [tickPop, setTickPop] = useState(false);
  const prevBlocksRef = useRef<number>(todayBlocks);

  useEffect(() => {
    if (todayBlocks > prevBlocksRef.current) {
      setTickPop(true);
      const id = window.setTimeout(() => setTickPop(false), 750);
      prevBlocksRef.current = todayBlocks;
      return () => window.clearTimeout(id);
    }
    prevBlocksRef.current = todayBlocks;
  }, [todayBlocks]);

  const statusLabel =
    status === 'running' ? 'In Flight' : status === 'paused' ? 'Paused' : 'Standby';

  return (
    <header className="flight-header">
      <div className="brand-cluster">
        <OrbitMark size={18} className="brand-mark" />
        <span className="brand-name">CHRONO</span>
        <span className="header-sep" aria-hidden="true" />
        <span className={`flight-pill flight-pill-${status}`}>
          <span className="flight-dot" aria-hidden="true" />
          <span>{statusLabel}</span>
        </span>
      </div>

      <div className="flight-metrics" aria-label="Daily focus telemetry">
        <div className="flight-metric-item">
          <span className="metric-key">Blocks</span>
          <span
            className={`metric-val tabular-nums ${tickPop ? 'metric-tick-pop' : ''}`}
          >
            {String(todayBlocks).padStart(2, '0')}
          </span>
        </div>
        <span className="header-sep" aria-hidden="true" />
        <div className="flight-metric-item">
          <span className="metric-key">Deep Work</span>
          <span className="metric-val tabular-nums">{todayMinutes}m</span>
        </div>
      </div>

      <div className="header-controls">
        <button
          type="button"
          className={`icon-pill-btn ${settings.crtEnabled ? 'pill-active' : ''}`}
          onClick={onToggleCrt}
          aria-pressed={settings.crtEnabled}
          title="Toggle HUD grid (C)"
        >
          <GridIcon size={14} />
          <span>HUD</span>
        </button>

        <button
          type="button"
          className={`icon-pill-btn ${settings.muted ? 'pill-muted' : ''}`}
          onClick={onToggleMute}
          aria-pressed={!settings.muted}
          title={settings.muted ? 'Unmute audio cues (M)' : 'Mute audio cues (M)'}
        >
          {settings.muted ? <VolumeOffIcon size={14} /> : <VolumeOnIcon size={14} />}
          <span>{settings.muted ? 'Muted' : 'Audio'}</span>
        </button>

        <button
          type="button"
          className="icon-pill-btn"
          onClick={onOpenSettings}
          title="Calibration & Telemetry Data (,)"
        >
          <SlidersIcon size={14} />
          <span>Config</span>
        </button>
      </div>
    </header>
  );
};