export const APP_VERSION = '1.0.12';
export const INSTALLED_VERSION_STORAGE_KEY = 'installed_game_version';
export const SILENT_UPDATE_DELAY_MS = 2000;

export interface FirebaseAppConfig {
  latest_version: string;
  force_update: boolean;
  update_url: string;
  update_message: string;
}

export const DEFAULT_FIREBASE_APP_CONFIG: FirebaseAppConfig = {
  latest_version: APP_VERSION,
  force_update: false,
  update_url: '',
  update_message: 'يتوفر إصدار جديد يتضمن آليات وأسلحة حديثة',
};

export interface VersionStorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function normalizeVersionString(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().replace(/^v/i, '');
}

/**
 * Reads the locally installed game version from localStorage('installed_game_version'),
 * falling back to APP_VERSION on first launch or storage unavailability.
 */
export function getInstalledGameVersion(
  storage: Pick<VersionStorageLike, 'getItem'> | null | undefined =
    typeof window !== 'undefined' ? window.localStorage : null
): string {
  if (!storage) return APP_VERSION;
  try {
    const saved = normalizeVersionString(storage.getItem(INSTALLED_VERSION_STORAGE_KEY));
    return saved || APP_VERSION;
  } catch {
    return APP_VERSION;
  }
}

export function saveInstalledGameVersion(
  version: string,
  storage: Pick<VersionStorageLike, 'setItem'> | null | undefined =
    typeof window !== 'undefined' ? window.localStorage : null
): string {
  const clean = normalizeVersionString(version) || APP_VERSION;
  if (!storage) return clean;
  try {
    storage.setItem(INSTALLED_VERSION_STORAGE_KEY, clean);
  } catch {
    // Ignore storage quota / private browsing errors
  }
  return clean;
}

/**
 * Compares two semantic version strings (e.g. "1.0.1" vs "1.0.0").
 * Returns > 0 when a > b, < 0 when a < b, 0 when equal.
 */
export function compareVersions(a: string, b: string): number {
  const cleanA = normalizeVersionString(a)
    .split(/[^0-9]+/)
    .filter(Boolean)
    .map((n) => Number.parseInt(n, 10) || 0);
  const cleanB = normalizeVersionString(b)
    .split(/[^0-9]+/)
    .filter(Boolean)
    .map((n) => Number.parseInt(n, 10) || 0);
  const len = Math.max(cleanA.length, cleanB.length, 3);
  for (let i = 0; i < len; i++) {
    const va = cleanA[i] ?? 0;
    const vb = cleanB[i] ?? 0;
    if (va !== vb) return va > vb ? 1 : -1;
  }
  return 0;
}

export function isNewerVersionAvailable(
  remoteVersion: string,
  installedVersion = getInstalledGameVersion()
): boolean {
  const cleanRemote = normalizeVersionString(remoteVersion);
  if (!cleanRemote) return false;
  return compareVersions(cleanRemote, installedVersion) > 0;
}

export function isMandatoryUpdateRequired(
  cfg: FirebaseAppConfig,
  currentVersion = getInstalledGameVersion()
): boolean {
  return isNewerVersionAvailable(cfg.latest_version, currentVersion);
}

/**
 * Builds the cache-busted reload URL for silent auto-updates without duplicating `?v=`.
 */
export function buildCacheBustUpdateUrl(
  updateUrl: string,
  currentHref: string,
  remoteVersion: string
): string {
  const cleanRemote = normalizeVersionString(remoteVersion) || APP_VERSION;
  const cleanUpdate = String(updateUrl || '').trim();
  try {
    const target = cleanUpdate
      ? new URL(cleanUpdate, currentHref)
      : new URL(currentHref);
    target.searchParams.set('v', cleanRemote);
    return target.toString();
  } catch {
    const sep = (cleanUpdate || currentHref).includes('?') ? '&' : '?';
    return `${cleanUpdate || currentHref}${sep}v=${encodeURIComponent(cleanRemote)}`;
  }
}

export async function clearBrowserCaches(): Promise<void> {
  if (typeof window === 'undefined' || !('caches' in window)) return;
  try {
    const keys = await window.caches.keys();
    await Promise.all(keys.map((key) => window.caches.delete(key)));
  } catch {
    // Ignore cache API failures on restricted contexts
  }
}
