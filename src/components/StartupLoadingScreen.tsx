import React from 'react';

export interface StartupLoadingScreenProps {
  percent: number;
  stageLabelAr: string;
  version: string;
  fadingOut?: boolean;
  completedCount?: number;
  totalCount?: number;
}

const LOADING_BG_SRC = '/assets/aistudio/image_a4af70b6_6a646738.jpg';

export const StartupLoadingScreen: React.FC<StartupLoadingScreenProps> = ({
  percent,
  stageLabelAr,
  version,
  fadingOut = false,
  completedCount = 0,
  totalCount = 0,
}) => {
  const clampedPct = Math.max(0, Math.min(100, Math.round(percent)));
  const showFileCounter = totalCount > 0 && clampedPct < 100;

  return (
    <div
      dir="rtl"
      role="status"
      aria-live="polite"
      data-testid="unified-loading-screen"
      className={`pointer-events-auto absolute inset-0 z-[9999] overflow-hidden bg-[#0a0806] select-none transition-opacity duration-300 ${
        fadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Full-bleed user-supplied desert loading artwork; slight upward framing crops out the static baked bar cleanly */}
      <img
        src={LOADING_BG_SRC}
        alt=""
        aria-hidden="true"
        loading="eager"
        decoding="sync"
        fetchPriority="high"
        draggable={false}
        style={{
          objectPosition: '50% 24%',
          transform: 'scale(1.11)',
          transformOrigin: '50% 10%',
        }}
        className="pointer-events-none absolute inset-0 w-full h-full object-cover"
      />

      {/* Subtle cinematic vignette & grounded dark lower edge so the live progress bar reads razor-sharp */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background: [
            'linear-gradient(180deg, rgba(10,8,6,0.28) 0%, rgba(10,8,6,0) 22%, rgba(10,8,6,0) 68%, rgba(8,7,5,0.68) 88%, rgba(6,5,4,0.92) 100%)',
            'radial-gradient(ellipse 88% 82% at 50% 42%, rgba(0,0,0,0) 56%, rgba(8,6,4,0.52) 100%)',
          ].join(', '),
        }}
      />

      {/* Quiet version mark in bottom-left */}
      <div
        dir="ltr"
        className="pointer-events-none absolute bottom-3 left-4 sm:bottom-5 sm:left-6 text-[10px] sm:text-[11px] font-mono tracking-wider text-[#f3dca0]/65 tabular-nums drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)]"
      >
        v{version}
      </div>

      {/* Live Programmed Golden Progress Bar matching reference geometry */}
      <div className="pointer-events-none absolute bottom-4 sm:bottom-6 left-1/2 -translate-x-1/2 w-[min(74vw,42rem)] flex flex-col gap-1.5">
        <div className="flex items-center justify-between px-1 text-[11px] sm:text-[12px] font-bold drop-shadow-[0_1px_6px_rgba(0,0,0,0.95)]">
          <span className="text-[#f5ebd2] truncate max-w-[75%]">
            {stageLabelAr}
            {showFileCounter ? (
              <span className="mr-1.5 text-[#dfc078]/85 font-mono text-[10px] sm:text-[11px] tabular-nums">
                ({completedCount}/{totalCount})
              </span>
            ) : null}
          </span>
          <span
            dir="ltr"
            data-testid="startup-loading-percent"
            className="font-mono text-[#ffe59e] tabular-nums shrink-0"
          >
            {clampedPct}%
          </span>
        </div>

        {/* Matte dark capsule track with warm thin gold border */}
        <div
          dir="ltr"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={clampedPct}
          aria-label="تقدم تحميل اللعبة"
          data-testid="startup-progress-track"
          className="relative w-full h-[10px] sm:h-[12px] rounded-full bg-[rgba(12,11,9,0.82)] border border-[#c9a35a]/58 shadow-[0_3px_14px_rgba(0,0,0,0.85),inset_0_1px_3px_rgba(0,0,0,0.9)] overflow-hidden"
        >
          {/* Luminous amber-gold fill */}
          <div
            data-testid="startup-progress-bar"
            style={{ width: `${clampedPct}%` }}
            className="relative h-full rounded-full bg-gradient-to-r from-[#a86b15] via-[#ebb548] to-[#fff4c2] shadow-[0_0_14px_rgba(245,193,76,0.75)] transition-[width] duration-250 ease-out"
          >
            {/* Bright incandescent leading-edge tip flare */}
            {clampedPct > 2 && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute right-0 top-1/2 -translate-y-1/2 w-5 h-full rounded-full bg-gradient-to-r from-transparent to-[#ffffff]/90 shadow-[0_0_10px_rgba(255,245,195,0.95)]"
              />
            )}
          </div>
        </div>
      </div>

      {/* Minimal rotating golden tactical ring spinner in bottom-right corner */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-3 right-4 sm:bottom-5 sm:right-6 w-7 h-7 sm:w-8 sm:h-8 flex items-center justify-center"
      >
        <svg
          viewBox="0 0 36 36"
          className="w-full h-full animate-spin"
          style={{ animationDuration: '1.6s' }}
        >
          <circle
            cx="18"
            cy="18"
            r="14"
            fill="none"
            stroke="rgba(218, 174, 86, 0.28)"
            strokeWidth="1.6"
          />
          <circle
            cx="18"
            cy="18"
            r="14"
            fill="none"
            stroke="#f5cb69"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeDasharray="24 66"
          />
        </svg>
        <span className="absolute w-3.5 h-3.5 rounded-full border border-[#c9a35a]/45" />
      </div>
    </div>
  );
};
