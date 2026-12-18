import test from 'node:test';
import assert from 'node:assert/strict';

import {
  upsertLaunch,
  getLaunch,
  listLaunches,
  upsertImpactItem,
  listImpactItems,
  upsertReadinessItem,
  listReadinessItems,
  upsertAsset,
  listAssets,
} from '../src/storage/entities.js';

function createMemoryKvs() {
  const store = new Map();
  return {
    store,
    async get(key) {
      return store.get(key);
    },
    async set(key, value) {
      store.set(key, value);
    },
  };
}

test('Launch repository supports upsert, get, list, and idempotent updates', async () => {
  const kvs = createMemoryKvs();

  assert.equal(await getLaunch('L-missing', kvs), null);
  assert.deepEqual(await listLaunches(kvs), []);

  const created = await upsertLaunch(
    {
      launchId: ' L-1 ',
      versionId: '10001',
      projectKey: 'APP',
      name: 'v2.4 Checkout',
      releaseDate: '2026-06-15',
      status: 'upcoming',
      lastScannedAt: '2026-06-01T10:00:00Z',
    },
    kvs
  );

  assert.deepEqual(created, {
    launchId: 'L-1',
    versionId: '10001',
    projectKey: 'APP',
    name: 'v2.4 Checkout',
    releaseDate: '2026-06-15',
    status: 'upcoming',
    lastScannedAt: '2026-06-01T10:00:00Z',
  });

  assert.deepEqual(await getLaunch('L-1', kvs), created);

  const updated = await upsertLaunch(
    {
      launchId: 'L-1',
      status: 'released',
      lastScannedAt: '2026-06-15T12:00:00Z',
    },
    kvs
  );

  assert.equal(updated.status, 'released');
  assert.equal(updated.name, 'v2.4 Checkout');
  assert.equal(updated.lastScannedAt, '2026-06-15T12:00:00Z');

  await upsertLaunch(
    {
      launchId: 'L-2',
      versionId: '10002',
      projectKey: 'CORE',
      name: 'v3.0 Auth',
      releaseDate: '2026-07-01',
    },
    kvs
  );

  const launches = await listLaunches(kvs);
  assert.equal(launches.length, 2);
  assert.deepEqual(
    launches.map((l) => l.launchId),
    ['L-1', 'L-2']
  );
  assert.deepEqual(kvs.store.get('launches:index'), ['L-1', 'L-2']);
});

test('ImpactItem repository supports idempotent upserts and per-launch isolation', async () => {
  const kvs = createMemoryKvs();

  const item1 = await upsertImpactItem(
    {
      launchId: 'L-1',
      issueKey: 'APP-101',
      customerFacing: true,
      departments: ['support', 'docs'],
      source: 'rule',
    },
    kvs
  );
  assert.deepEqual(item1, {
    launchId: 'L-1',
    issueKey: 'APP-101',
    customerFacing: true,
    departments: ['support', 'docs'],
    source: 'rule',
  });

  // Re-upsert same (launchId, issueKey) updates without duplicating index entry
  const item1Updated = await upsertImpactItem(
    {
      launchId: 'L-1',
      issueKey: 'APP-101',
      departments: ['support', 'docs', 'marketing'],
      source: 'manual',
    },
    kvs
  );
  assert.deepEqual(item1Updated.departments, ['support', 'docs', 'marketing']);
  assert.equal(item1Updated.source, 'manual');
  assert.equal(item1Updated.customerFacing, true);

  await upsertImpactItem(
    {
      launchId: 'L-2',
      issueKey: 'APP-101',
      customerFacing: false,
      departments: ['legal'],
    },
    kvs
  );

  const l1Items = await listImpactItems('L-1', kvs);
  const l2Items = await listImpactItems('L-2', kvs);

  assert.equal(l1Items.length, 1);
  assert.equal(l1Items[0].launchId, 'L-1');
  assert.equal(l1Items[0].source, 'manual');

  assert.equal(l2Items.length, 1);
  assert.equal(l2Items[0].launchId, 'L-2');
  assert.equal(l2Items[0].customerFacing, false);
});

test('ReadinessItem repository supports idempotent upserts and per-launch isolation', async () => {
  const kvs = createMemoryKvs();

  const created = await upsertReadinessItem(
    {
      launchId: 'L-1',
      department: 'support',
      taskType: 'FAQ',
      required: true,
      gtmIssueKey: null,
      status: 'todo',
    },
    kvs
  );
  assert.deepEqual(created, {
    launchId: 'L-1',
    department: 'support',
    taskType: 'FAQ',
    required: true,
    gtmIssueKey: null,
    status: 'todo',
  });

  const updated = await upsertReadinessItem(
    {
      launchId: 'L-1',
      department: 'support',
      taskType: 'FAQ',
      gtmIssueKey: 'GTM-42',
      status: 'in-progress',
    },
    kvs
  );
  assert.equal(updated.gtmIssueKey, 'GTM-42');
  assert.equal(updated.status, 'in-progress');
  assert.equal(updated.required, true);

  await upsertReadinessItem(
    {
      launchId: 'L-1',
      department: 'docs',
      taskType: 'Release docs',
      status: 'done',
    },
    kvs
  );

  await upsertReadinessItem(
    {
      launchId: 'L-2',
      department: 'support',
      taskType: 'FAQ',
      status: 'todo',
    },
    kvs
  );

  const l1Items = await listReadinessItems('L-1', kvs);
  const l2Items = await listReadinessItems('L-2', kvs);

  assert.equal(l1Items.length, 2);
  assert.deepEqual(
    l1Items.map((i) => `${i.department}:${i.taskType}`),
    ['support:FAQ', 'docs:Release docs']
  );
  assert.equal(l2Items.length, 1);
  assert.equal(l2Items[0].launchId, 'L-2');
});

test('Asset repository supports idempotent upserts and per-launch isolation', async () => {
  const kvs = createMemoryKvs();

  const draft = await upsertAsset(
    {
      launchId: 'L-1',
      type: 'faq',
      content: 'Initial FAQ draft',
      sourceIssueKeys: ['APP-101'],
      status: 'draft',
    },
    kvs
  );
  assert.deepEqual(draft, {
    launchId: 'L-1',
    type: 'faq',
    content: 'Initial FAQ draft',
    sourceIssueKeys: ['APP-101'],
    status: 'draft',
  });

  const approved = await upsertAsset(
    {
      launchId: 'L-1',
      type: 'faq',
      content: 'Approved FAQ content',
      sourceIssueKeys: ['APP-101', 'APP-102'],
      status: 'approved',
    },
    kvs
  );
  assert.equal(approved.status, 'approved');
  assert.equal(approved.content, 'Approved FAQ content');

  await upsertAsset(
    {
      launchId: 'L-2',
      type: 'faq',
      content: 'Other launch FAQ',
    },
    kvs
  );

  const l1Assets = await listAssets('L-1', kvs);
  const l2Assets = await listAssets('L-2', kvs);

  assert.equal(l1Assets.length, 1);
  assert.equal(l1Assets[0].status, 'approved');
  assert.equal(l2Assets.length, 1);
  assert.equal(l2Assets[0].status, 'draft');
});

test('Repositories validate required keys and enum values', async () => {
  const kvs = createMemoryKvs();

  await assert.rejects(() => upsertLaunch(null, kvs), /Launch must be an object/);
  await assert.rejects(() => upsertLaunch({ launchId: '  ' }, kvs), /launchId/);
  await assert.rejects(
    () => upsertLaunch({ launchId: 'L-1', status: 'invalid' }, kvs),
    /status/
  );
  await assert.rejects(() => getLaunch('', kvs), /launchId/);

  await assert.rejects(
    () => upsertImpactItem({ launchId: 'L-1', issueKey: '' }, kvs),
    /issueKey/
  );
  await assert.rejects(
    () =>
      upsertImpactItem(
        { launchId: 'L-1', issueKey: 'APP-1', source: 'ai' },
        kvs
      ),
    /source/
  );
  await assert.rejects(() => listImpactItems('', kvs), /launchId/);

  await assert.rejects(
    () =>
      upsertReadinessItem(
        { launchId: 'L-1', department: '', taskType: 'FAQ' },
        kvs
      ),
    /department/
  );
  await assert.rejects(
    () =>
      upsertReadinessItem(
        { launchId: 'L-1', department: 'support', taskType: '' },
        kvs
      ),
    /taskType/
  );
  await assert.rejects(
    () =>
      upsertReadinessItem(
        {
          launchId: 'L-1',
          department: 'support',
          taskType: 'FAQ',
          status: 'blocked',
        },
        kvs
      ),
    /status/
  );

  await assert.rejects(
    () => upsertAsset({ launchId: 'L-1', type: 'blog' }, kvs),
    /type/
  );
  await assert.rejects(
    () => upsertAsset({ launchId: 'L-1', type: 'faq', status: 'published' }, kvs),
    /status/
  );
});
