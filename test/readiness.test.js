import test from 'node:test';
import assert from 'node:assert/strict';

import {
  computeColorStatus,
  getLaunchReadiness,
  syncReadinessChecklist,
} from '../src/readiness/score.js';
import {
  upsertImpactItem,
  upsertLaunch,
  upsertReadinessItem,
} from '../src/storage/entities.js';
import { saveSettings } from '../src/storage/settings.js';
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

test('computeColorStatus handles zero required, 100%, null tMinusDays, and red/yellow/green thresholds', () => {
  const thresholds = { redDays: 3, yellowDays: 7 };

  assert.equal(
    computeColorStatus({ scorePercent: 0, tMinusDays: 1, thresholds, totalRequired: 0 }),
    'green'
  );
  assert.equal(
    computeColorStatus({ scorePercent: 100, tMinusDays: 0, thresholds, totalRequired: 4 }),
    'green'
  );
  assert.equal(
    computeColorStatus({ scorePercent: 50, tMinusDays: null, thresholds, totalRequired: 2 }),
    'green'
  );
  assert.equal(
    computeColorStatus({ scorePercent: 50, tMinusDays: 8, thresholds, totalRequired: 2 }),
    'green'
  );
  assert.equal(
    computeColorStatus({ scorePercent: 50, tMinusDays: 7, thresholds, totalRequired: 2 }),
    'yellow'
  );
  assert.equal(
    computeColorStatus({ scorePercent: 50, tMinusDays: 4, thresholds, totalRequired: 2 }),
    'yellow'
  );
  assert.equal(
    computeColorStatus({ scorePercent: 50, tMinusDays: 3, thresholds, totalRequired: 2 }),
    'red'
  );
  assert.equal(
    computeColorStatus({ scorePercent: 50, tMinusDays: -1, thresholds, totalRequired: 2 }),
    'red'
  );
});

test('syncReadinessChecklist initializes required items from customerFacing impacts and uses Launch prep fallback', async () => {
  const kvsImpl = createMockKvs();
  await upsertLaunch(
    {
      launchId: 'APP:100',
      versionId: '100',
      projectKey: 'APP',
      name: 'v1.0',
      releaseDate: '2026-05-10',
      status: 'upcoming',
    },
    kvsImpl
  );

  await upsertImpactItem(
    {
      launchId: 'APP:100',
      issueKey: 'APP-1',
      customerFacing: true,
      departments: ['support', 'custom-dept'],
      source: 'rule',
    },
    kvsImpl
  );
  await upsertImpactItem(
    {
      launchId: 'APP:100',
      issueKey: 'APP-2',
      customerFacing: false,
      departments: ['legal'],
      source: 'rule',
    },
    kvsImpl
  );

  const items = await syncReadinessChecklist('APP:100', kvsImpl);
  assert.equal(items.length, 3);

  const byKey = new Map(items.map((item) => [`${item.department}:${item.taskType}`, item]));
  assert.deepEqual(byKey.get('support:FAQ'), {
    launchId: 'APP:100',
    department: 'support',
    taskType: 'FAQ',
    required: true,
    gtmIssueKey: null,
    status: 'todo',
  });
  assert.equal(byKey.get('support:KB article').status, 'todo');
  assert.equal(byKey.get('custom-dept:Launch prep').required, true);
  assert.equal(byKey.has('legal:Privacy & pricing review'), false);
});

test('syncReadinessChecklist is idempotent and preserves existing done items', async () => {
  const kvsImpl = createMockKvs();
  await upsertLaunch(
    {
      launchId: 'APP:200',
      versionId: '200',
      projectKey: 'APP',
      name: 'v2.0',
      releaseDate: '2026-05-10',
      status: 'upcoming',
    },
    kvsImpl
  );
  await upsertImpactItem(
    {
      launchId: 'APP:200',
      issueKey: 'APP-10',
      customerFacing: true,
      departments: ['support', 'docs'],
      source: 'manual',
    },
    kvsImpl
  );

  await upsertReadinessItem(
    {
      launchId: 'APP:200',
      department: 'support',
      taskType: 'FAQ',
      required: true,
      gtmIssueKey: 'GTM-42',
      status: 'done',
    },
    kvsImpl
  );

  const syncedOnce = await syncReadinessChecklist('APP:200', kvsImpl);
  const syncedTwice = await syncReadinessChecklist('APP:200', kvsImpl);

  assert.equal(syncedOnce.length, 3);
  assert.equal(syncedTwice.length, 3);

  const faq = syncedTwice.find(
    (item) => item.department === 'support' && item.taskType === 'FAQ'
  );
  assert.equal(faq.status, 'done');
  assert.equal(faq.gtmIssueKey, 'GTM-42');
});

test('getLaunchReadiness computes per-department and overall scores and threshold colors', async () => {
  const kvsImpl = createMockKvs();
  await saveSettings(
    {
      thresholds: { redDays: 2, yellowDays: 6 },
    },
    kvsImpl
  );

  await upsertLaunch(
    {
      launchId: 'APP:300',
      versionId: '300',
      projectKey: 'APP',
      name: 'v3.0',
      releaseDate: '2026-05-10',
      status: 'upcoming',
    },
    kvsImpl
  );

  await upsertImpactItem(
    {
      launchId: 'APP:300',
      issueKey: 'APP-20',
      customerFacing: true,
      departments: ['support', 'docs'],
      source: 'rule',
    },
    kvsImpl
  );

  await upsertReadinessItem(
    {
      launchId: 'APP:300',
      department: 'support',
      taskType: 'FAQ',
      status: 'done',
      required: true,
    },
    kvsImpl
  );
  await upsertReadinessItem(
    {
      launchId: 'APP:300',
      department: 'docs',
      taskType: 'Release docs',
      status: 'done',
      required: true,
    },
    kvsImpl
  );
  // Optional item should not affect required/done counts
  await upsertReadinessItem(
    {
      launchId: 'APP:300',
      department: 'docs',
      taskType: 'Optional video',
      status: 'todo',
      required: false,
    },
    kvsImpl
  );

  // At T-5d (within yellowDays=6, > redDays=2):
  // support: 1/2 = 50% -> yellow
  // docs: 1/1 = 100% -> green
  // overall: 2/3 = 67% -> yellow
  const yellowResult = await getLaunchReadiness(
    'APP:300',
    kvsImpl,
    new Date('2026-05-05T00:00:00Z')
  );
  assert.equal(yellowResult.overall.done, 2);
  assert.equal(yellowResult.overall.required, 3);
  assert.equal(yellowResult.overall.scorePercent, 67);
  assert.equal(yellowResult.overall.tMinusDays, 5);
  assert.equal(yellowResult.overall.color, 'yellow');

  const support = yellowResult.byDepartment.find((d) => d.department === 'support');
  const docs = yellowResult.byDepartment.find((d) => d.department === 'docs');
  assert.deepEqual(
    { done: support.done, required: support.required, scorePercent: support.scorePercent, color: support.color },
    { done: 1, required: 2, scorePercent: 50, color: 'yellow' }
  );
  assert.deepEqual(
    { done: docs.done, required: docs.required, scorePercent: docs.scorePercent, color: docs.color },
    { done: 1, required: 1, scorePercent: 100, color: 'green' }
  );

  // At T-2d (<= redDays=2): incomplete overall & support become red, docs stays green
  const redResult = await getLaunchReadiness(
    'APP:300',
    kvsImpl,
    new Date('2026-05-08T00:00:00Z')
  );
  assert.equal(redResult.overall.color, 'red');
  assert.equal(
    redResult.byDepartment.find((d) => d.department === 'support').color,
    'red'
  );
  assert.equal(
    redResult.byDepartment.find((d) => d.department === 'docs').color,
    'green'
  );

  // At T-10d (> yellowDays=6): incomplete overall & support are green
  const greenResult = await getLaunchReadiness(
    'APP:300',
    kvsImpl,
    new Date('2026-04-30T00:00:00Z')
  );
  assert.equal(greenResult.overall.color, 'green');
});

test('getLaunchReadiness rejects missing launch and resolver validates launchId', async () => {
  const kvsImpl = createMockKvs();
  await assert.rejects(
    () => getLaunchReadiness('APP:missing', kvsImpl),
    /Launch not found: APP:missing/
  );
  await assert.rejects(
    () => resolverHandler({ call: { functionKey: 'getLaunchReadiness', payload: {} }, context: {} }),
    /launchId must be a non-empty string/
  );
});
