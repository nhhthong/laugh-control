import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import yaml from 'js-yaml';
import { kvs } from '@forge/kvs';

import { getIssueLaunchContext } from '../src/readiness/issue-context.js';
import {
  upsertImpactItem,
  upsertLaunch,
  upsertReadinessItem,
} from '../src/storage/entities.js';
import { issuePanelResolverHandler, resolverHandler } from '../src/index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');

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

test('manifest.yml declares jira:issuePanel wired to issue-panel-resource and global-page-resolver', async () => {
  const raw = await fs.readFile(path.join(REPO_ROOT, 'manifest.yml'), 'utf8');
  const manifest = yaml.load(raw);

  const issuePanels = manifest?.modules?.['jira:issuePanel'] ?? [];
  const panel = issuePanels.find((m) => m.key === 'launch-control-issue-panel');
  assert.ok(panel, 'launch-control-issue-panel must be declared');
  assert.equal(panel.resource, 'issue-panel-resource');
  assert.equal(panel.resolver?.function, 'global-page-resolver');
  assert.equal(panel.render, 'native');
  assert.equal(panel.title, 'Launch Control');

  const resources = manifest?.resources ?? [];
  const panelResource = resources.find((r) => r.key === 'issue-panel-resource');
  assert.ok(panelResource, 'issue-panel-resource must be declared');
  assert.equal(panelResource.path, 'src/ui/issue-panel.jsx');
});

test('getIssueLaunchContext returns gtm-task context with launch, department, status, and source issues', async () => {
  const kvsImpl = createMockKvs();

  await upsertLaunch(
    {
      launchId: 'APP:100',
      versionId: '100',
      projectKey: 'APP',
      name: 'v1.0 Launch',
      releaseDate: '2026-06-15',
      status: 'upcoming',
    },
    kvsImpl
  );

  await upsertImpactItem(
    {
      launchId: 'APP:100',
      issueKey: 'APP-10',
      customerFacing: true,
      departments: ['support', 'docs'],
      source: 'rule',
    },
    kvsImpl
  );
  await upsertImpactItem(
    {
      launchId: 'APP:100',
      issueKey: 'APP-11',
      customerFacing: false,
      departments: ['support'],
      source: 'manual',
    },
    kvsImpl
  );

  await upsertReadinessItem(
    {
      launchId: 'APP:100',
      department: 'support',
      taskType: 'FAQ',
      required: true,
      gtmIssueKey: 'GTM-42',
      status: 'in-progress',
    },
    kvsImpl
  );

  const ctx = await getIssueLaunchContext('GTM-42', kvsImpl);
  assert.equal(ctx.issueKey, 'GTM-42');
  assert.equal(ctx.role, 'gtm-task');
  assert.deepEqual(ctx.engineeringImpacts, []);
  assert.deepEqual(ctx.gtmTasks, [
    {
      launchId: 'APP:100',
      launchName: 'v1.0 Launch',
      releaseDate: '2026-06-15',
      department: 'support',
      taskType: 'FAQ',
      status: 'in-progress',
      sourceIssueKeys: ['APP-10'],
    },
  ]);
});

test('getIssueLaunchContext returns engineering-issue context across impacted launches', async () => {
  const kvsImpl = createMockKvs();

  await upsertLaunch(
    {
      launchId: 'APP:100',
      versionId: '100',
      projectKey: 'APP',
      name: 'v1.0 Launch',
      releaseDate: '2026-06-15',
      status: 'upcoming',
    },
    kvsImpl
  );
  await upsertLaunch(
    {
      launchId: 'APP:200',
      versionId: '200',
      projectKey: 'APP',
      name: 'v2.0 Launch',
      releaseDate: '2026-07-01',
      status: 'upcoming',
    },
    kvsImpl
  );

  await upsertImpactItem(
    {
      launchId: 'APP:100',
      issueKey: 'APP-10',
      customerFacing: true,
      departments: ['support', 'marketing'],
      source: 'rule',
    },
    kvsImpl
  );
  await upsertImpactItem(
    {
      launchId: 'APP:200',
      issueKey: 'APP-10',
      customerFacing: false,
      departments: [],
      source: 'manual',
    },
    kvsImpl
  );

  const ctx = await getIssueLaunchContext('APP-10', kvsImpl);
  assert.equal(ctx.issueKey, 'APP-10');
  assert.equal(ctx.role, 'engineering-issue');
  assert.deepEqual(ctx.gtmTasks, []);
  assert.deepEqual(ctx.engineeringImpacts, [
    {
      launchId: 'APP:100',
      launchName: 'v1.0 Launch',
      releaseDate: '2026-06-15',
      customerFacing: true,
      departments: ['support', 'marketing'],
      source: 'rule',
    },
    {
      launchId: 'APP:200',
      launchName: 'v2.0 Launch',
      releaseDate: '2026-07-01',
      customerFacing: false,
      departments: [],
      source: 'manual',
    },
  ]);
});

test('getIssueLaunchContext returns none for untracked issue and rejects empty issueKey', async () => {
  const kvsImpl = createMockKvs();

  const ctx = await getIssueLaunchContext('OTHER-99', kvsImpl);
  assert.deepEqual(ctx, {
    issueKey: 'OTHER-99',
    role: 'none',
    gtmTasks: [],
    engineeringImpacts: [],
  });

  await assert.rejects(() => getIssueLaunchContext('', kvsImpl), /issueKey/);
  await assert.rejects(() => getIssueLaunchContext(null, kvsImpl), /issueKey/);
});

test('getIssueLaunchContext resolver is wired in resolverHandler with context fallback', async () => {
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
  await upsertReadinessItem(
    {
      launchId: 'CORE:10',
      department: 'docs',
      taskType: 'Release docs',
      required: true,
      gtmIssueKey: 'GTM-77',
      status: 'done',
    },
    kvsImpl
  );

  const getMock = mock.method(kvs, 'get', (key) => kvsImpl.get(key));
  const setMock = mock.method(kvs, 'set', (key, value) => kvsImpl.set(key, value));

  try {
    assert.equal(issuePanelResolverHandler, resolverHandler);

    const viaPayload = await resolverHandler({
      call: { functionKey: 'getIssueLaunchContext', payload: { issueKey: 'GTM-77' } },
      context: {},
    });
    assert.equal(viaPayload.role, 'gtm-task');
    assert.equal(viaPayload.gtmTasks[0].launchId, 'CORE:10');

    const viaContext = await resolverHandler({
      call: { functionKey: 'getIssueLaunchContext', payload: {} },
      context: { extension: { issue: { key: 'GTM-77' } } },
    });
    assert.equal(viaContext.role, 'gtm-task');
    assert.equal(viaContext.gtmTasks[0].status, 'done');
  } finally {
    getMock.mock.restore();
    setMock.mock.restore();
  }
});
