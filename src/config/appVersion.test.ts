import test from 'node:test';
import assert from 'node:assert/strict';
import {
  APP_VERSION,
  INSTALLED_VERSION_STORAGE_KEY,
  buildCacheBustUpdateUrl,
  compareVersions,
  DEFAULT_FIREBASE_APP_CONFIG,
  getInstalledGameVersion,
  isMandatoryUpdateRequired,
  isNewerVersionAvailable,
  saveInstalledGameVersion,
} from './appVersion.ts';

function createMemoryStorage(initial: Record<string, string> = {}) {
  const map = new Map<string, string>(Object.entries(initial));
  return {
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
  };
}

test('APP_VERSION and INSTALLED_VERSION_STORAGE_KEY defaults', () => {
  assert.equal(APP_VERSION, '1.0.30');
  assert.equal(INSTALLED_VERSION_STORAGE_KEY, 'installed_game_version');
  assert.equal(DEFAULT_FIREBASE_APP_CONFIG.latest_version, '1.0.30');
  assert.equal(DEFAULT_FIREBASE_APP_CONFIG.force_update, false);
});

test('compareVersions handles equal and newer semver values accurately', () => {
  assert.equal(compareVersions('1.0.0', '1.0.0'), 0);
  assert.equal(compareVersions('v1.0.0', '1.0.0'), 0);
  assert.equal(compareVersions('1.0.1', '1.0.0'), 1);
  assert.equal(compareVersions('1.2.0', '1.1.9'), 1);
  assert.equal(compareVersions('2.0.0', '1.9.9'), 1);
  assert.equal(compareVersions('0.9.9', '1.0.0'), -1);
});

test('getInstalledGameVersion falls back to APP_VERSION when empty and reads saved value afterward', () => {
  const storage = createMemoryStorage();
  assert.equal(getInstalledGameVersion(storage), APP_VERSION);

  saveInstalledGameVersion('v1.0.1', storage);
  assert.equal(storage.getItem(INSTALLED_VERSION_STORAGE_KEY), '1.0.1');
  assert.equal(getInstalledGameVersion(storage), '1.0.1');
});

test('isNewerVersionAvailable prevents repeat update once installed_game_version matches remote latest_version', () => {
  const storage = createMemoryStorage();
  // First launch: installed is empty -> falls back to 1.0.30 -> remote 1.0.31 triggers update
  assert.equal(
    isNewerVersionAvailable('1.0.31', getInstalledGameVersion(storage)),
    true
  );

  // Saved immediately before reload
  saveInstalledGameVersion('1.0.31', storage);

  // Subsequent opens: installed === remote -> skips update completely
  assert.equal(
    isNewerVersionAvailable('1.0.31', getInstalledGameVersion(storage)),
    false
  );
  assert.equal(
    isMandatoryUpdateRequired(
      {
        latest_version: '1.0.31',
        force_update: true,
        update_url: '',
        update_message: '',
      },
      getInstalledGameVersion(storage)
    ),
    false
  );

  // Next remote release 1.0.32 triggers update again
  assert.equal(
    isNewerVersionAvailable('1.0.32', getInstalledGameVersion(storage)),
    true
  );
});

test('buildCacheBustUpdateUrl appends ?v= cleanly with or without updateUrl', () => {
  assert.equal(
    buildCacheBustUpdateUrl('', 'https://game.example.com/?autostart=1', '1.0.1'),
    'https://game.example.com/?autostart=1&v=1.0.1'
  );
  assert.equal(
    buildCacheBustUpdateUrl('https://cdn.example.com/play', 'https://game.example.com/', '1.0.2'),
    'https://cdn.example.com/play?v=1.0.2'
  );
});
