import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { kvs } from '@forge/kvs';

import { getReadinessBoard } from '../src/readiness/board.js';
import {
  upsertImpactItem,
  upsertLaunch,
  upsertReadinessItem,
} from '../src/storage/entities.js';
import { DEFAULT_DEPARTMENTS, saveSettings } from '../src/storage/settings.js';
import { resolverHandler } from '../src/index.js';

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

test('getReadinessBoard returns default departments and empty launches when no launches exist', async () => {
  const kvsImpl = createMockKvs();
  const board = await getReadinessBoard(kvsImpl, new Date('2026-05-01T00:00:00Z'));

  assert.deepEqual(board.departments, DEFAULT_DEPARTMENTS);
  assert.deepEqual(board.launches, []);
});

test('getReadinessBoard sorts launches (upcoming soonest first, then released) and computes per-department scores and colors', async () => {
  const kvsImpl = createMockKvs();
  const now = new Date('2026-05-01T00:00:00Z');

  await saveSettings(
    {
      departments: ['support', 'docs'],
      checklistByDepartment: {
        support: ['FAQ', 'KB article'],
        docs: ['Release docs'],
      },
      thresholds: { redDays: 3, yellowDays: 7 },
    },
    kvsImpl
  );

  // Released launch (should come after upcoming)
  await upsertLaunch(
    {
      launchId: 'APP:100',
      versionId: '100',
      projectKey: 'APP',
      name: 'v1.0',
      releaseDate: '2026-04-28',
      status: 'released',
    },
    kvsImpl
  );

  // Upcoming launch further out (T-6d -> yellow when incomplete)
  await upsertLaunch(
    {
      launchId: 'APP:200',
      versionId: '200',
      projectKey: 'APP',
      name: 'v2.0',
      releaseDate: '2026-05-07',
      status: 'upcoming',
    },
    kvsImpl
  );
  await upsertImpactItem(
    {
      launchId: 'APP:200',
      issueKey: 'APP-20',
      customerFacing: true,
      departments: ['docs'],
      source: 'rule',
    },
    kvsImpl
  );

  // Upcoming launch soonest (T-2d -> red when incomplete, green when 100%)
  await upsertLaunch(
    {
      launchId: 'APP:300',
      versionId: '300',
      projectKey: 'APP',
      name: 'v3.0',
      releaseDate: '2026-05-03',
      status: 'upcoming',
    },
    kvsImpl
  );
  await upsertImpactItem(
    {
      launchId: 'APP:300',
      issueKey: 'APP-30',
      customerFacing: true,
      departments: ['support', 'docs'],
      source: 'rule',
    },
    kvsImpl
  );
  await upsertReadinessItem(
    {
      launchId: 'APP:300',
      department: 'docs',
      taskType: 'Release docs',
      status: 'done',
    },
    kvsImpl
  );

  // Upcoming launch with no releaseDate (should sort after dated upcoming launches)
  await upsertLaunch(
    {
      launchId: 'APP:400',
      versionId: '400',
      projectKey: 'APP',
      name: 'v4.0-tbd',
      releaseDate: null,
      status: 'upcoming',
    },
    kvsImpl
  );

  const board = await getReadinessBoard(kvsImpl, now);

  assert.deepEqual(board.departments, ['support', 'docs']);
  assert.deepEqual(
    board.launches.map((l) => l.launchId),
    ['APP:300', 'APP:200', 'APP:400', 'APP:100']
  );

  const v3 = board.launches[0];
  assert.equal(v3.name, 'v3.0');
  assert.equal(v3.projectKey, 'APP');
  assert.equal(v3.status, 'upcoming');
  assert.equal(v3.releaseDate, '2026-05-03');
  assert.equal(v3.tMinusDays, 2);
  assert.deepEqual(v3.overall, {
    done: 1,
    required: 3,
    scorePercent: 33,
    color: 'red',
    tMinusDays: 2,
  });

  const v3ByDept = new Map(v3.byDepartment.map((d) => [d.department, d]));
  assert.deepEqual(v3ByDept.get('support'), {
    department: 'support',
    done: 0,
    required: 2,
    scorePercent: 0,
    color: 'red',
  });
  assert.deepEqual(v3ByDept.get('docs'), {
    department: 'docs',
    done: 1,
    required: 1,
    scorePercent: 100,
    color: 'green',
  });

  const v2 = board.launches[1];
  assert.equal(v2.tMinusDays, 6);
  assert.equal(v2.overall.color, 'yellow');
  assert.equal(v2.overall.scorePercent, 0);

  const v4 = board.launches[2];
  assert.equal(v4.tMinusDays, null);
  assert.equal(v4.overall.color, 'green');
  assert.equal(v4.overall.scorePercent, 100);

  const v1 = board.launches[3];
  assert.equal(v1.status, 'released');
  assert.equal(v1.tMinusDays, -3);
});

test('getReadinessBoard resolver is wired in resolverHandler', async () => {
  const kvsImpl = createMockKvs();
  await upsertLaunch(
    {
      launchId: 'CORE:10',
      versionId: '10',
      projectKey: 'CORE',
      name: 'Core 1.0',
      releaseDate: '2026-06-01',
      status: 'upcoming',
    },
    kvsImpl
  );

  const getMock = mock.method(kvs, 'get', (key) => kvsImpl.get(key));
  const setMock = mock.method(kvs, 'set', (key, value) => kvsImpl.set(key, value));

  try {
    const result = await resolverHandler({
      call: { functionKey: 'getReadinessBoard', payload: {} },
      context: {},
    });

    assert.deepEqual(result.departments, DEFAULT_DEPARTMENTS);
    assert.equal(result.launches.length, 1);
    assert.equal(result.launches[0].launchId, 'CORE:10');
    assert.equal(result.launches[0].name, 'Core 1.0');
  } finally {
    getMock.mock.restore();
    setMock.mock.restore();
  }
});
