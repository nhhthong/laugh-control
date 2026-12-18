import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import yaml from 'js-yaml';

import {
  classifyVersionStatus,
  computeTMinusDays,
  scanWatchedProjects,
} from '../src/radar/scanner.js';
import { handleVersionEvent } from '../src/triggers/version.js';
import { saveSettings } from '../src/storage/settings.js';
import { listLaunches } from '../src/storage/entities.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

function createMockKvs() {
  const store = new Map();
  return {
    async get(key) {
      return store.has(key) ? store.get(key) : undefined;
    },
    async set(key, value) {
      store.set(key, value);
    },
  };
}

test('computeTMinusDays computes integer days and returns null for missing/invalid dates', () => {
  const now = new Date('2026-12-18T15:30:00Z');

  assert.equal(computeTMinusDays('2026-12-18', now), 0);
  assert.equal(computeTMinusDays('2026-12-25', now), 7);
  assert.equal(computeTMinusDays('2026-12-15', now), -3);
  assert.equal(computeTMinusDays(null, now), null);
  assert.equal(computeTMinusDays(undefined, now), null);
  assert.equal(computeTMinusDays('not-a-date', now), null);
});

test('classifyVersionStatus classifies released, archived, upcoming within window, and null outside', () => {
  const now = new Date('2026-12-18T10:00:00Z');

  assert.equal(
    classifyVersionStatus({ id: '1', released: true, releaseDate: '2027-03-01' }, 14, now),
    'released'
  );
  assert.equal(
    classifyVersionStatus({ id: '2', archived: true, releaseDate: '2026-12-20' }, 14, now),
    'archived'
  );
  assert.equal(
    classifyVersionStatus({ id: '3', released: false, releaseDate: '2027-01-01' }, 14, now),
    'upcoming'
  );
  assert.equal(
    classifyVersionStatus({ id: '4', released: false, releaseDate: '2026-12-10' }, 14, now),
    'upcoming'
  );
  assert.equal(
    classifyVersionStatus({ id: '5', released: false, releaseDate: '2027-01-02' }, 14, now),
    null
  );
  assert.equal(
    classifyVersionStatus({ id: '6', released: false }, 14, now),
    null
  );
});

test('scanWatchedProjects filters by lookaheadDays, includes released versions, and persists Launches', async () => {
  const kvsImpl = createMockKvs();
  await saveSettings(
    {
      watchedProjects: ['APP', 'CORE'],
      lookaheadDays: 14,
    },
    kvsImpl
  );

  const now = new Date('2026-12-18T12:00:00Z');
  const versionsByProject = {
    APP: [
      { id: '101', name: 'v1.0', releaseDate: '2026-12-25', released: false, archived: false },
      { id: '102', name: 'v1.1', releaseDate: '2027-02-01', released: false, archived: false },
      { id: '103', name: 'v0.9', releaseDate: '2026-11-01', released: true, archived: false },
    ],
    CORE: [
      { id: '201', name: 'core-2.0', releaseDate: '2026-12-20', released: false, archived: false },
    ],
  };

  const requestJira = async (pathArg) => {
    const rawPath = String(pathArg?.value ?? pathArg);
    const match = rawPath.match(/\/rest\/api\/3\/project\/([^/]+)\/versions/);
    const projectKey = match?.[1];
    return {
      ok: true,
      status: 200,
      async json() {
        return versionsByProject[projectKey] ?? [];
      },
    };
  };

  const result = await scanWatchedProjects({ requestJira, kvsImpl, now });

  assert.deepEqual(result.scannedProjects, ['APP', 'CORE']);
  assert.equal(result.errors.length, 0);
  assert.equal(result.launches.length, 3);

  const launchIds = result.launches.map((l) => l.launchId);
  assert.deepEqual(launchIds, ['APP:101', 'APP:103', 'CORE:201']);

  const stored = await listLaunches(kvsImpl);
  assert.equal(stored.length, 3);
  assert.equal(stored.find((l) => l.launchId === 'APP:101')?.status, 'upcoming');
  assert.equal(stored.find((l) => l.launchId === 'APP:103')?.status, 'released');
  assert.equal(result.launches.find((l) => l.launchId === 'CORE:201')?.tMinusDays, 2);
});

test('scanWatchedProjects records per-project HTTP and network errors without aborting other projects', async () => {
  const kvsImpl = createMockKvs();
  await saveSettings(
    {
      watchedProjects: ['BAD', 'ERR', 'GOOD'],
      lookaheadDays: 14,
    },
    kvsImpl
  );

  const now = new Date('2026-12-18T12:00:00Z');
  const requestJira = async (pathArg) => {
    const rawPath = String(pathArg?.value ?? pathArg);
    if (rawPath.includes('/BAD/')) {
      return {
        ok: false,
        status: 404,
        async text() {
          return 'Project not found';
        },
      };
    }
    if (rawPath.includes('/ERR/')) {
      throw new Error('Network timeout');
    }
    return {
      ok: true,
      status: 200,
      async json() {
        return [{ id: '301', name: 'v3.0', releaseDate: '2026-12-21', released: false }];
      },
    };
  };

  const result = await scanWatchedProjects({ requestJira, kvsImpl, now });

  assert.equal(result.errors.length, 2);
  assert.equal(result.errors[0].projectKey, 'BAD');
  assert.equal(result.errors[0].status, 404);
  assert.equal(result.errors[1].projectKey, 'ERR');
  assert.match(result.errors[1].error, /Network timeout/);

  assert.equal(result.launches.length, 1);
  assert.equal(result.launches[0].launchId, 'GOOD:301');
});

test('handleVersionEvent triggers scanOnMatch only for non-selfGenerated watched project events', async () => {
  let scanCalls = 0;
  const scanOnMatch = async () => {
    scanCalls += 1;
    return { scannedProjects: ['DEMO'], launches: [], errors: [] };
  };

  await handleVersionEvent(
    { eventType: 'avi:jira:updated:version', selfGenerated: true, version: { id: '1', projectKey: 'DEMO' } },
    {},
    { watchedProjects: ['DEMO'], scanOnMatch }
  );
  assert.equal(scanCalls, 0);

  await handleVersionEvent(
    { eventType: 'avi:jira:created:version', selfGenerated: false, version: { id: '2', projectKey: 'OTHER' } },
    {},
    { watchedProjects: ['DEMO'], scanOnMatch }
  );
  assert.equal(scanCalls, 0);

  const res = await handleVersionEvent(
    { eventType: 'avi:jira:created:version', selfGenerated: false, version: { id: '3', projectKey: 'DEMO' } },
    {},
    { watchedProjects: ['DEMO'], scanOnMatch }
  );
  assert.equal(scanCalls, 1);
  assert.equal(res.processed, true);
  assert.ok(res.scanResult);
});

test('manifest.yml declares daily scheduledTrigger for radar scan', () => {
  const raw = fs.readFileSync(path.join(rootDir, 'manifest.yml'), 'utf8');
  const manifest = yaml.load(raw);

  const scheduled = manifest.modules?.scheduledTrigger ?? [];
  const daily = scheduled.find((t) => t.key === 'daily-radar-scan');
  assert.ok(daily, 'daily-radar-scan scheduledTrigger must be declared');
  assert.equal(daily.function, 'daily-scan-fn');
  assert.equal(daily.interval, 'day');

  const fns = manifest.modules?.function ?? [];
  const fn = fns.find((f) => f.key === 'daily-scan-fn');
  assert.ok(fn, 'daily-scan-fn function must be declared');
  assert.equal(fn.handler, 'index.dailyScan');
});
