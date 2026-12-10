import React from 'react';

interface IconProps {
  size?: number;
  className?: string;
}

export const OrbitMark: React.FC<IconProps> = ({ size = 18, className }) => (
  <svg width={size} height={size} viewBox="0 0 20 20" fill="none" className={className} aria-hidden="true">
    <circle cx="10" cy="10" r="7.5" stroke="currentColor" strokeWidth="1.4" strokeOpacity="0.45" />
    <path d="M10 2.5A7.5 7.5 0 0 1 17.5 10" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    <circle cx="10" cy="10" r="2" fill="currentColor" />
  </svg>
);

export const PlayIcon: React.FC<IconProps> = ({ size = 14, className }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="currentColor" className={className} aria-hidden="true">
    <path d="M4.2 3.1a.6.6 0 0 1 .9-.52l8.2 4.9a.6.6 0 0 1 0 1.04l-8.2 4.9a.6.6 0 0 1-.9-.52V3.1Z" />
  </svg>
);

export const PauseIcon: React.FC<IconProps> = ({ size = 14, className }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="currentColor" className={className} aria-hidden="true">
    <rect x="3.5" y="3" width="3" height="10" rx="0.8" />
    <rect x="9.5" y="3" width="3" height="10" rx="0.8" />
  </svg>
);

export const ResetIcon: React.FC<IconProps> = ({ size = 14, className }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
    <path d="M3.2 7.8a4.8 4.8 0 1 1 1.4 3.4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    <path d="M3.2 4.5v3.3h3.3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const SkipIcon: React.FC<IconProps> = ({ size = 14, className }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
    <path d="M3.5 3.6v8.8L9.8 8 3.5 3.6Z" fill="currentColor" />
    <path d="M12 3.8v8.4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
  </svg>
);

export const VolumeOnIcon: React.FC<IconProps> = ({ size = 14, className }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
    <path d="M3 6.2h2.6L9 3.4v9.2L5.6 9.8H3V6.2Z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
    <path d="M11.4 5.6a3.4 3.4 0 0 1 0 4.8" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    <path d="M13.3 4a5.7 5.7 0 0 1 0 8" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
  </svg>
);

export const VolumeOffIcon: React.FC<IconProps> = ({ size = 14, className }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
    <path d="M3 6.2h2.6L9 3.4v9.2L5.6 9.8H3V6.2Z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
    <path d="m11.2 6.2 3.2 3.6m0-3.6-3.2 3.6" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
  </svg>
);

export const SlidersIcon: React.FC<IconProps> = ({ size = 14, className }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
    <path d="M2.5 4.5h11M2.5 11.5h11" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    <circle cx="5.5" cy="4.5" r="1.6" fill="var(--bg-surface)" stroke="currentColor" strokeWidth="1.4" />
    <circle cx="10.5" cy="11.5" r="1.6" fill="var(--bg-surface)" stroke="currentColor" strokeWidth="1.4" />
  </svg>
);

export const GridIcon: React.FC<IconProps> = ({ size = 14, className }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
    <rect x="2.5" y="2.5" width="11" height="11" rx="1.5" stroke="currentColor" strokeWidth="1.3" />
    <path d="M8 2.5v11M2.5 8h11" stroke="currentColor" strokeWidth="1.2" strokeOpacity="0.6" />
  </svg>
);

export const CheckIcon: React.FC<IconProps> = ({ size = 12, className }) => (
  <svg width={size} height={size} viewBox="0 0 14 14" fill="none" className={className} aria-hidden="true">
    <path d="m3 7.3 2.6 2.6 5.4-5.6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const CloseIcon: React.FC<IconProps> = ({ size = 13, className }) => (
  <svg width={size} height={size} viewBox="0 0 14 14" fill="none" className={className} aria-hidden="true">
    <path d="m3.5 3.5 7 7m0-7-7 7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
);

export const PlusIcon: React.FC<IconProps> = ({ size = 14, className }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
    <path d="M8 3.2v9.6M3.2 8h9.6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
  </svg>
);