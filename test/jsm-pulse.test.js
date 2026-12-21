import test from 'node:test';
import assert from 'node:assert/strict';

import {
  deleteLaunch,
  listPulseSnapshots,
  upsertLaunch,
  upsertPulseSnapshot,
} from '../src/storage/entities.js';
import {
  BASELINE_WINDOW_DAYS,
  computePostLaunchPulse,
  evaluatePulseSpike,
  MIN_ALERT_TICKETS,
  POST_WINDOW_DAYS,
  runDailyPulseScan,
  SPIKE_RATIO_THRESHOLD,
} from '../src/jsm/pulse.js';
import { resolverHandler } from '../src/index.js';

function createMockKvs() {
  const store = new Map();
  return {
    store,
    async get(key) {
      return store.has(key) ? store.get(key) : undefined;
    },
    async set(key, value) {
      store.set(key, value);
    },
    async delete(key) {
      store.delete(key);
    },
  };
}

function makeJsonResponse(status, body) {
  return {
    status,
    ok: status >= 200 && status < 300,
    async json() {
      return body;
    },
    async text() {
      return typeof body === 'string' ? body : JSON.stringify(body);
    },
  };
}

test('PulseSnapshot repository supports idempotent upsert, listing, validation, and deleteLaunch cleanup', async () => {
  const kvsImpl = createMockKvs();

  await upsertLaunch(
    { launchId: 'CORE:50', name: 'v5.0', status: 'released' },
    kvsImpl
  );

  const first = await upsertPulseSnapshot(
    {
      launchId: 'CORE:50',
      date: '2026-07-05',
      postReleaseCount: 12,
      baselineCount: 14,
      baselineDailyAvg: 1,
      postDailyAvg: 1.71,
      ratio: 1.71,
      alert: true,
    },
    kvsImpl
  );
  assert.equal(first.launchId, 'CORE:50');
  assert.equal(first.date, '2026-07-05');
  assert.equal(first.postReleaseCount, 12);
  assert.equal(first.alert, true);

  // Idempotent upsert on same date preserves omitted fields
  const updated = await upsertPulseSnapshot(
    {
      launchId: 'CORE:50',
      date: '2026-07-05',
      postReleaseCount: 14,
      postDailyAvg: 2,
      ratio: 2,
    },
    kvsImpl
  );
  assert.equal(updated.baselineCount, 14);
  assert.equal(updated.baselineDailyAvg, 1);
  assert.equal(updated.postReleaseCount, 14);
  assert.equal(updated.alert, true);

  const listed = await listPulseSnapshots('CORE:50', kvsImpl);
  assert.equal(listed.length, 1);
  assert.equal(listed[0].date, '2026-07-05');

  // Validation checks
  await assert.rejects(
    () =>
      upsertPulseSnapshot(
        { launchId: 'CORE:50', date: '07/05/2026' },
        kvsImpl
      ),
    /YYYY-MM-DD/
  );
  await assert.rejects(
    () =>
      upsertPulseSnapshot(
        { launchId: 'CORE:50', date: '2026-07-06', postReleaseCount: -1 },
        kvsImpl
      ),
    /non-negative number/
  );
  await assert.rejects(
    () =>
      upsertPulseSnapshot(
        { launchId: 'CORE:50', date: '2026-07-06', alert: 'yes' },
        kvsImpl
      ),
    /alert must be a boolean/
  );

  const deleted = await deleteLaunch('CORE:50', kvsImpl);
  assert.equal(deleted, true);
  assert.deepEqual(await listPulseSnapshots('CORE:50', kvsImpl), []);
  assert.equal(kvsImpl.store.has('pulse-snapshot:CORE:50:2026-07-05'), false);
  assert.equal(kvsImpl.store.has('pulse-snapshot:index:CORE:50'), false);
});

test('evaluatePulseSpike flags spikes, ignores normal volume, and handles zero baseline', () => {
  assert.equal(POST_WINDOW_DAYS, 7);
  assert.equal(BASELINE_WINDOW_DAYS, 14);
  assert.equal(SPIKE_RATIO_THRESHOLD, 1.5);
  assert.equal(MIN_ALERT_TICKETS, 3);

  // Clear spike: 14 tickets in 7d (2/day) vs 14 in 14d (1/day) -> ratio 2.0
  const spike = evaluatePulseSpike({ postReleaseCount: 14, baselineCount: 14 });
  assert.equal(spike.postDailyAvg, 2);
  assert.equal(spike.baselineDailyAvg, 1);
  assert.equal(spike.ratio, 2);
  assert.equal(spike.alert, true);

  // Normal volume: 7 tickets in 7d (1/day) vs 14 in 14d (1/day) -> ratio 1.0
  const normal = evaluatePulseSpike({ postReleaseCount: 7, baselineCount: 14 });
  assert.equal(normal.postDailyAvg, 1);
  assert.equal(normal.baselineDailyAvg, 1);
  assert.equal(normal.ratio, 1);
  assert.equal(normal.alert, false);

  // Below MIN_ALERT_TICKETS even with high ratio: 2 tickets vs 1 baseline
  const lowVolume = evaluatePulseSpike({ postReleaseCount: 2, baselineCount: 1 });
  assert.equal(lowVolume.alert, false);

  // Zero baseline with >= MIN_ALERT_TICKETS triggers alert
  const zeroBaselineSpike = evaluatePulseSpike({
    postReleaseCount: 3,
    baselineCount: 0,
  });
  assert.equal(zeroBaselineSpike.baselineDailyAvg, 0);
  assert.equal(zeroBaselineSpike.postDailyAvg, 0.43);
  assert.equal(zeroBaselineSpike.ratio, 3);
  assert.equal(zeroBaselineSpike.alert, true);

  // Zero baseline with < MIN_ALERT_TICKETS does not alert
  const zeroBaselineQuiet = evaluatePulseSpike({
    postReleaseCount: 2,
    baselineCount: 0,
  });
  assert.equal(zeroBaselineQuiet.alert, false);

  // Zero tickets everywhere
  const empty = evaluatePulseSpike({ postReleaseCount: 0, baselineCount: 0 });
  assert.equal(empty.ratio, 0);
  assert.equal(empty.alert, false);
});

test('computePostLaunchPulse queries JSM service desks, computes 7d vs 14d pulse, and persists snapshot', async () => {
  const kvsImpl = createMockKvs();

  await assert.rejects(
    () => computePostLaunchPulse({ launchId: 'MISSING:1', kvsImpl }),
    /Launch not found/
  );

  await upsertLaunch(
    {
      launchId: 'CORE:500',
      versionId: '500',
      projectKey: 'CORE',
      name: 'v5.0 GA',
      releaseDate: '2026-07-15',
      status: 'released',
    },
    kvsImpl
  );

  const seenJqls = [];
  const mockRequestJira = async (routePath) => {
    const url = routePath?.value ?? String(routePath);
    if (url.includes('/rest/servicedeskapi/servicedesk')) {
      return makeJsonResponse(200, {
        values: [{ id: '1', projectKey: 'SUP' }],
      });
    }
    if (url.includes('/rest/api/3/search/jql')) {
      seenJqls.push(url);
      if (url.includes('2026-07-01') && url.includes('2026-07-15')) {
        // 14-day baseline: 14 issues (1/day)
        return makeJsonResponse(200, {
          issues: Array.from({ length: 14 }, (_, i) => ({ key: `SUP-B${i}` })),
          isLast: true,
        });
      }
      if (url.includes('2026-07-15') && url.includes('2026-07-22')) {
        // 7-day post-release: 15 issues (2.14/day) -> spike!
        return makeJsonResponse(200, {
          issues: Array.from({ length: 15 }, (_, i) => ({ key: `SUP-P${i}` })),
          isLast: true,
        });
      }
    }
    return makeJsonResponse(404, 'Not found');
  };

  const result = await computePostLaunchPulse({
    launchId: 'CORE:500',
    requestJira: mockRequestJira,
    kvsImpl,
    now: new Date('2026-07-18T12:00:00Z'),
  });

  assert.equal(result.status, 'ok');
  assert.equal(result.launchId, 'CORE:500');
  assert.equal(seenJqls.length, 2);
  assert.equal(result.latest.date, '2026-07-18');
  assert.equal(result.latest.baselineCount, 14);
  assert.equal(result.latest.postReleaseCount, 15);
  assert.equal(result.latest.baselineDailyAvg, 1);
  assert.equal(result.latest.postDailyAvg, 2.14);
  assert.equal(result.latest.ratio, 2.14);
  assert.equal(result.latest.alert, true);
  assert.equal(result.snapshots.length, 1);
});

test('computePostLaunchPulse degrades gracefully when JSM is absent (403, 404, or thrown error per R0.7)', async () => {
  const kvsImpl = createMockKvs();
  await upsertLaunch(
    {
      launchId: 'CORE:600',
      name: 'v6.0',
      releaseDate: '2026-08-01',
      status: 'released',
    },
    kvsImpl
  );

  const res404 = await computePostLaunchPulse({
    launchId: 'CORE:600',
    requestJira: async () => makeJsonResponse(404, ''),
    kvsImpl,
  });
  assert.equal(res404.status, 'unavailable');
  assert.equal(res404.latest, null);
  assert.deepEqual(res404.snapshots, []);
  assert.match(res404.message, /404|unavailable/i);

  const res403 = await computePostLaunchPulse({
    launchId: 'CORE:600',
    requestJira: async () => makeJsonResponse(403, 'Forbidden'),
    kvsImpl,
  });
  assert.equal(res403.status, 'unavailable');
  assert.equal(res403.latest, null);
  assert.match(res403.message, /Forbidden/i);

  const resThrow = await computePostLaunchPulse({
    launchId: 'CORE:600',
    requestJira: async () => {
      throw new Error('Network unreachable');
    },
    kvsImpl,
  });
  assert.equal(resThrow.status, 'unavailable');
  assert.equal(resThrow.latest, null);
  assert.match(resThrow.message, /Network unreachable/);
});

test('runDailyPulseScan processes only released launches and handles unavailable JSM gracefully', async () => {
  const kvsImpl = createMockKvs();
  await upsertLaunch(
    { launchId: 'CORE:1', name: 'Upcoming', status: 'upcoming' },
    kvsImpl
  );
  await upsertLaunch(
    {
      launchId: 'CORE:2',
      name: 'Released',
      releaseDate: '2026-07-10',
      status: 'released',
    },
    kvsImpl
  );
  await upsertLaunch(
    { launchId: 'CORE:3', name: 'Archived', status: 'archived' },
    kvsImpl
  );

  const results = await runDailyPulseScan({
    kvsImpl,
    requestJira: async () => makeJsonResponse(404, ''),
    now: new Date('2026-07-12T00:00:00Z'),
  });

  assert.equal(results.length, 1);
  assert.equal(results[0].launchId, 'CORE:2');
  assert.equal(results[0].status, 'unavailable');
  assert.equal(results[0].alert, false);
});

test('resolverHandler validates inputs for getLaunchPulse and refreshLaunchPulse', async () => {
  await assert.rejects(
    () =>
      resolverHandler({
        call: { functionKey: 'getLaunchPulse', payload: {} },
        context: {},
      }),
    /launchId must be a non-empty string/
  );
  await assert.rejects(
    () =>
      resolverHandler({
        call: { functionKey: 'refreshLaunchPulse', payload: { launchId: '  ' } },
        context: {},
      }),
    /launchId must be a non-empty string/
  );
});
