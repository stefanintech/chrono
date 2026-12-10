import React from 'react';

export const ShortcutFooter: React.FC = () => {
  return (
    <footer className="quiet-footer" aria-label="Keyboard shortcuts">
      <span><kbd>Space</kbd> Start/Pause</span>
      <span className="foot-dot">{'\u00B7'}</span>
      <span><kbd>R</kbd> Reset</span>
      <span className="foot-dot">{'\u00B7'}</span>
      <span><kbd>S</kbd> Skip</span>
      <span className="foot-dot">{'\u00B7'}</span>
      <span><kbd>T</kbd> Telemetry</span>
      <span className="foot-dot">{'\u00B7'}</span>
      <span><kbd>N</kbd> New Task</span>
      <span className="foot-dot">{'\u00B7'}</span>
      <span><kbd>J</kbd>/<kbd>K</kbd> Navigate</span>
      <span className="foot-dot">{'\u00B7'}</span>
      <span><kbd>Enter</kbd> Bind</span>
      <span className="foot-dot">{'\u00B7'}</span>
      <span><kbd>D</kbd> Done</span>
      <span className="foot-dot">{'\u00B7'}</span>
      <span><kbd>M</kbd> Mute</span>
      <span className="foot-dot">{'\u00B7'}</span>
      <span><kbd>C</kbd> HUD</span>
      <span className="foot-dot">{'\u00B7'}</span>
      <span><kbd>,</kbd> Config</span>
    </footer>
  );
};