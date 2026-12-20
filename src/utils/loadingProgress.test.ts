import assert from 'node:assert/strict';
import test from 'node:test';
import { computeUnifiedLoadProgress } from './loadingProgress';

test('loading progress starts cleanly and never exceeds 99% before all assets finish', () => {
  const start = computeUnifiedLoadProgress({
    updateCheckDone: false,
    assetPreloadPercent: 0,
    assetPreloadDone: false,
    networkDownloads: 0,
    sceneLoadProgress: 0,
    isSceneLoading: true,
    loadingTimedOut: false,
    currentLabelAr: '',
    prevDisplayedPct: 0,
  });
  assert.ok(start.percent >= 3 && start.percent < 15);
  assert.equal(start.allReady, false);

  const almost = computeUnifiedLoadProgress({
    updateCheckDone: true,
    assetPreloadPercent: 100,
    assetPreloadDone: false,
    networkDownloads: 2,
    sceneLoadProgress: 100,
    isSceneLoading: false,
    loadingTimedOut: false,
    currentLabelAr: 'مجسم النخيل الواقعي',
    prevDisplayedPct: 95,
  });
  assert.equal(almost.percent, 99);
  assert.equal(almost.allReady, false);
});

test('loading progress is strictly monotonic even if asset estimates adjust downward', () => {
  const dropped = computeUnifiedLoadProgress({
    updateCheckDone: true,
    assetPreloadPercent: 25,
    assetPreloadDone: false,
    networkDownloads: 3,
    sceneLoadProgress: 20,
    isSceneLoading: true,
    loadingTimedOut: false,
    currentLabelAr: 'مجسم دبابة M1 Abrams',
    prevDisplayedPct: 68,
  });
  assert.equal(dropped.percent, 68);
});

test('loading progress completes cleanly at 100% when all phases finish or timeout fires', () => {
  const done = computeUnifiedLoadProgress({
    updateCheckDone: true,
    assetPreloadPercent: 100,
    assetPreloadDone: true,
    networkDownloads: 1,
    sceneLoadProgress: 100,
    isSceneLoading: false,
    loadingTimedOut: false,
    currentLabelAr: 'تم تحميل وحفظ ملفات اللعبة',
    prevDisplayedPct: 99,
  });
  assert.equal(done.percent, 100);
  assert.equal(done.allReady, true);

  const timedOut = computeUnifiedLoadProgress({
    updateCheckDone: false,
    assetPreloadPercent: 40,
    assetPreloadDone: false,
    networkDownloads: 1,
    sceneLoadProgress: 30,
    isSceneLoading: true,
    loadingTimedOut: true,
    currentLabelAr: 'جاري تحميل',
    prevDisplayedPct: 50,
  });
  assert.equal(timedOut.percent, 100);
  assert.equal(timedOut.allReady, true);
});
