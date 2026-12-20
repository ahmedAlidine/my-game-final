import React, { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { APP_VERSION, SILENT_UPDATE_DELAY_MS } from '../config/appVersion';

interface StartupUpdateGateProps {
  status: 'checking' | 'updating' | 'allowed';
  currentVersion?: string;
  latestVersion: string;
  updateMessage?: string;
}

export const StartupUpdateGate: React.FC<StartupUpdateGateProps> = ({
  status,
  currentVersion = APP_VERSION,
  latestVersion,
  updateMessage,
}) => {
  const [progressPct, setProgressPct] = useState<number>(18);

  useEffect(() => {
    if (status !== 'updating') {
      setProgressPct(18);
      return;
    }
    const raf1 = window.requestAnimationFrame(() => {
      setProgressPct(100);
    });
    return () => window.cancelAnimationFrame(raf1);
  }, [status]);

  if (status !== 'updating') {
    return null;
  }

  return (
    <div
      dir="rtl"
      role="status"
      aria-live="polite"
      aria-labelledby="silent-update-title"
      data-testid="silent-update-screen"
      className="fixed inset-0 z-[999999] flex flex-col items-center justify-center bg-[#06090e] text-[#f8fafc] p-5 select-none"
    >
      <div className="w-full max-w-md rounded-2xl bg-gradient-to-b from-[#131b26] to-[#0a0f16] border-2 border-amber-400 p-6 shadow-[0_24px_60px_rgba(0,0,0,0.95)] flex flex-col items-center text-center gap-4">
        <div className="w-16 h-16 rounded-2xl bg-amber-500/15 border-2 border-amber-400 flex items-center justify-center shadow-[0_0_24px_rgba(245,158,11,0.35)]">
          <RefreshCw className="w-8 h-8 text-amber-400 animate-spin" />
        </div>

        <div className="space-y-2">
          <h1
            id="silent-update-title"
            className="text-xl sm:text-2xl font-black text-amber-300 tracking-tight"
          >
            جاري تحميل وتثبيت التحديث...
          </h1>
          <div
            dir="ltr"
            className="flex items-center justify-center gap-2 text-xs font-mono font-bold tabular-nums"
          >
            <span className="px-2 py-0.5 rounded bg-slate-800 border border-slate-600 text-slate-300">
              v{currentVersion}
            </span>
            <span className="text-amber-400">→</span>
            <span className="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-400 text-amber-200">
              v{latestVersion}
            </span>
          </div>
        </div>

        {updateMessage && (
          <div className="w-full rounded-xl bg-[#090d14] border border-slate-700/80 px-3.5 py-2.5 text-xs sm:text-sm text-slate-300 leading-relaxed">
            {updateMessage}
          </div>
        )}

        <div className="w-full space-y-2">
          <div className="w-full h-3 rounded-full bg-[#151e2b] border border-[#334155] overflow-hidden shadow-inner">
            <div
              data-testid="silent-update-progress"
              style={{
                width: `${progressPct}%`,
                transition: `width ${Math.max(400, SILENT_UPDATE_DELAY_MS - 150)}ms cubic-bezier(0.22, 1, 0.36, 1)`,
              }}
              className="h-full rounded-full bg-gradient-to-r from-[#d97706] via-[#f59e0b] to-[#fde68a]"
            />
          </div>
          <p className="text-[11px] font-medium text-slate-400">
            يتم تحديث القاعدة تلقائياً وإعادة التشغيل خلال لحظات...
          </p>
        </div>
      </div>
    </div>
  );
};
