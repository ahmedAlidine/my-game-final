export interface UnifiedLoadProgressInput {
  updateCheckDone: boolean;
  assetPreloadPercent: number;
  assetPreloadDone: boolean;
  networkDownloads: number;
  sceneLoadProgress: number;
  isSceneLoading: boolean;
  loadingTimedOut: boolean;
  currentLabelAr: string;
  prevDisplayedPct: number;
}

export interface UnifiedLoadProgressResult {
  percent: number;
  stageLabelAr: string;
  allReady: boolean;
}

function clampPct(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return value < 0 ? 0 : value > 100 ? 100 : value;
}

/**
 * Computes a smooth, strictly monotonic 0..100 startup loading percentage
 * backed by update check, offline/hosted asset preload, and 3D scene compilation.
 * Holds at max 99% until every phase finishes (or timeout triggers).
 */
export function computeUnifiedLoadProgress(
  input: UnifiedLoadProgressInput
): UnifiedLoadProgressResult {
  const prev = clampPct(input.prevDisplayedPct);
  const allReady =
    input.loadingTimedOut ||
    (input.updateCheckDone && input.assetPreloadDone && !input.isSceneLoading);

  if (allReady) {
    return {
      percent: 100,
      stageLabelAr: 'تم تجهيز المعركة — جاري الدخول',
      allReady: true,
    };
  }

  const updateWeight = input.updateCheckDone ? 8 : 2;
  const assetWeight = (clampPct(input.assetPreloadPercent) / 100) * 58;
  const sceneWeight = (clampPct(input.sceneLoadProgress) / 100) * 34;
  const rawPct = Math.round(updateWeight + assetWeight + sceneWeight);
  const boundedPct = Math.max(3, Math.min(99, rawPct));
  const percent = Math.max(Math.min(99, prev), boundedPct);

  let stageLabelAr: string;
  if (!input.updateCheckDone) {
    stageLabelAr = 'فحص التحديثات وتجهيز الاتصال';
  } else if (!input.assetPreloadDone) {
    stageLabelAr = input.currentLabelAr
      ? input.currentLabelAr
      : input.networkDownloads > 0
        ? 'جاري تحميل ملفات وأصول اللعبة'
        : 'استرجاع الملفات من الذاكرة المحلية';
  } else {
    stageLabelAr = 'تجهيز المعسكر والآليات والميدان';
  }

  return {
    percent,
    stageLabelAr,
    allReady: false,
  };
}
