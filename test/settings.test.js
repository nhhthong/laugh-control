import test from 'node:test';
import assert from 'node:assert/strict';

import {
  DEFAULT_DEPARTMENTS,
  DEFAULT_SETTINGS,
  SETTINGS_KEY,
  getSettings,
  saveSettings,
} from '../src/storage/settings.js';

function createMemoryKvs() {
  const store = new Map();
  return {
    async get(key) {
      return store.get(key);
    },
    async set(key, value) {
      store.set(key, value);
    },
  };
}

test('getSettings returns D-3 defaults when storage is empty', async () => {
  const kvs = createMemoryKvs();
  const settings = await getSettings(kvs);

  assert.deepEqual(settings.watchedProjects, []);
  assert.equal(settings.gtmProjectKey, 'GTM');
  assert.deepEqual(settings.departments, DEFAULT_DEPARTMENTS);
  assert.deepEqual(settings.departments, [
    'support',
    'sales',
    'marketing',
    'docs',
    'legal',
  ]);
  assert.equal(settings.lookaheadDays, 14);
  assert.deepEqual(settings.thresholds, { redDays: 3, yellowDays: 7 });
  assert.deepEqual(
    settings.checklistByDepartment,
    DEFAULT_SETTINGS.checklistByDepartment
  );
});

test('getSettings merges partial stored settings with defaults', async () => {
  const kvs = createMemoryKvs();
  await kvs.set(SETTINGS_KEY, {
    watchedProjects: ['APP'],
    lookaheadDays: 21,
  });

  const settings = await getSettings(kvs);
  assert.deepEqual(settings.watchedProjects, ['APP']);
  assert.equal(settings.gtmProjectKey, 'GTM');
  assert.equal(settings.lookaheadDays, 21);
  assert.deepEqual(settings.departments, DEFAULT_DEPARTMENTS);
  assert.deepEqual(settings.thresholds, { redDays: 3, yellowDays: 7 });
});

test('saveSettings validates, normalizes, and persists round-trip', async () => {
  const kvs = createMemoryKvs();
  const saved = await saveSettings(
    {
      watchedProjects: [' APP ', 'CORE'],
      gtmProjectKey: ' LAUNCH ',
      departments: ['support', 'docs'],
      checklistByDepartment: {
        support: ['FAQ'],
        docs: ['Release notes'],
      },
      lookaheadDays: 30,
      thresholds: { redDays: 2, yellowDays: 5 },
    },
    kvs
  );

  assert.deepEqual(saved.watchedProjects, ['APP', 'CORE']);
  assert.equal(saved.gtmProjectKey, 'LAUNCH');
  assert.deepEqual(saved.departments, ['support', 'docs']);
  assert.deepEqual(saved.checklistByDepartment, {
    support: ['FAQ'],
    docs: ['Release notes'],
  });
  assert.equal(saved.lookaheadDays, 30);
  assert.deepEqual(saved.thresholds, { redDays: 2, yellowDays: 5 });

  const loaded = await getSettings(kvs);
  assert.deepEqual(loaded, saved);
});

test('saveSettings supports partial updates while preserving existing fields', async () => {
  const kvs = createMemoryKvs();
  await saveSettings(
    {
      watchedProjects: ['APP'],
      gtmProjectKey: 'GTM2',
      lookaheadDays: 10,
    },
    kvs
  );

  const loaded = await getSettings(kvs);
  assert.deepEqual(loaded.watchedProjects, ['APP']);
  assert.equal(loaded.gtmProjectKey, 'GTM2');
  assert.equal(loaded.lookaheadDays, 10);
  assert.deepEqual(loaded.departments, DEFAULT_DEPARTMENTS);
});

test('saveSettings rejects invalid inputs', async () => {
  const kvs = createMemoryKvs();

  await assert.rejects(() => saveSettings(null, kvs), /object/);
  await assert.rejects(() => saveSettings([], kvs), /object/);
  await assert.rejects(
    () => saveSettings({ gtmProjectKey: '   ' }, kvs),
    /gtmProjectKey/
  );
  await assert.rejects(
    () => saveSettings({ watchedProjects: 'APP' }, kvs),
    /watchedProjects/
  );
  await assert.rejects(
    () => saveSettings({ watchedProjects: [''] }, kvs),
    /watchedProjects\[0\]/
  );
  await assert.rejects(
    () => saveSettings({ departments: [] }, kvs),
    /departments/
  );
  await assert.rejects(
    () => saveSettings({ checklistByDepartment: {} }, kvs),
    /checklistByDepartment/
  );
  await assert.rejects(
    () => saveSettings({ checklistByDepartment: { support: [] } }, kvs),
    /checklistByDepartment\.support/
  );
  await assert.rejects(
    () => saveSettings({ lookaheadDays: 0 }, kvs),
    /lookaheadDays/
  );
  await assert.rejects(
    () => saveSettings({ lookaheadDays: -5 }, kvs),
    /lookaheadDays/
  );
  await assert.rejects(
    () => saveSettings({ thresholds: { redDays: 0, yellowDays: 5 } }, kvs),
    /redDays/
  );
  await assert.rejects(
    () => saveSettings({ thresholds: { redDays: 10, yellowDays: 5 } }, kvs),
    /less than or equal/
  );
});
