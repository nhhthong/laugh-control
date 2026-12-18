import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import yaml from 'js-yaml';

import {
  handleCreateMissingGtmTasks,
  handleGetLaunchStatus,
  handleListMissingReadiness,
  handleSaveAssetDraft,
  resolveLaunch,
} from '../src/rovo/actions.js';
import {
  listAssets,
  listReadinessItems,
  upsertImpactItem,
  upsertLaunch,
  upsertReadinessItem,
} from '../src/storage/entities.js';
import { saveSettings } from '../src/storage/settings.js';
import * as indexExports from '../src/index.js';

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

function jsonResponse(status, body) {
  return {
    ok: status >= 200 && status < 300,
    status,
    async json() {
      return body;
    },
    async text() {
      return JSON.stringify(body);
    },
  };
}

async function seedLaunchData(kvsImpl) {
  await saveSettings(
    {
      watchedProjects: ['DEMO'],
      gtmProjectKey: 'GTM',
      checklistByDepartment: {
        support: ['FAQ', 'KB article'],
        sales: ['Talk track'],
      },
    },
    kvsImpl
  );

  await upsertLaunch(
    {
      launchId: 'DEMO:1001',
      versionId: '1001',
      projectKey: 'DEMO',
      name: 'Release v2.0',
      releaseDate: '2026-06-01',
      status: 'upcoming',
    },
    kvsImpl
  );

  await upsertImpactItem(
    {
      launchId: 'DEMO:1001',
      issueKey: 'DEMO-42',
      customerFacing: true,
      departments: ['support', 'sales'],
      source: 'rule',
    },
    kvsImpl
  );

  await upsertReadinessItem(
    {
      launchId: 'DEMO:1001',
      department: 'support',
      taskType: 'FAQ',
      required: true,
      gtmIssueKey: 'GTM-10',
      status: 'done',
    },
    kvsImpl
  );
  await upsertReadinessItem(
    {
      launchId: 'DEMO:1001',
      department: 'support',
      taskType: 'KB article',
      required: true,
      gtmIssueKey: null,
      status: 'todo',
    },
    kvsImpl
  );
  await upsertReadinessItem(
    {
      launchId: 'DEMO:1001',
      department: 'sales',
      taskType: 'Talk track',
      required: true,
      gtmIssueKey: null,
      status: 'in-progress',
    },
    kvsImpl
  );
}

test('resolveLaunch resolves by launchId, projectKey + case-insensitive versionName, or returns null', async () => {
  const kvsImpl = createMockKvs();
  await seedLaunchData(kvsImpl);

  const byId = await resolveLaunch({ launchId: 'DEMO:1001' }, kvsImpl);
  assert.equal(byId?.launchId, 'DEMO:1001');

  const byNameAndProject = await resolveLaunch(
    { projectKey: 'demo', versionName: '  release V2.0 ' },
    kvsImpl
  );
  assert.equal(byNameAndProject?.launchId, 'DEMO:1001');

  const byNameOnly = await resolveLaunch(
    { versionName: 'RELEASE V2.0' },
    kvsImpl
  );
  assert.equal(byNameOnly?.launchId, 'DEMO:1001');

  assert.equal(await resolveLaunch({}, kvsImpl), null);
  assert.equal(await resolveLaunch({ projectKey: 'DEMO' }, kvsImpl), null);
  assert.equal(await resolveLaunch({ launchId: 'MISSING:1' }, kvsImpl), null);
  assert.equal(
    await resolveLaunch({ projectKey: 'OTHER', versionName: 'Release v2.0' }, kvsImpl),
    null
  );
});

test('handleGetLaunchStatus returns launch readiness summary, board summary, or Launch not found', async () => {
  const kvsImpl = createMockKvs();
  await seedLaunchData(kvsImpl);

  const single = await handleGetLaunchStatus(
    { projectKey: 'DEMO', versionName: 'release v2.0' },
    { kvsImpl }
  );
  assert.equal(single.ok, true);
  assert.equal(single.launchId, 'DEMO:1001');
  assert.equal(single.name, 'Release v2.0');
  assert.equal(single.projectKey, 'DEMO');
  assert.equal(single.status, 'upcoming');
  assert.equal(single.releaseDate, '2026-06-01');
  assert.equal(single.overall.done, 1);
  assert.equal(single.overall.required, 3);
  assert.equal(single.overall.scorePercent, 33);
  assert.equal(single.byDepartment.length, 2);

  const board = await handleGetLaunchStatus({}, { kvsImpl });
  assert.equal(board.ok, true);
  assert.ok(Array.isArray(board.departments));
  assert.equal(board.launches.length, 1);
  assert.equal(board.launches[0].launchId, 'DEMO:1001');

  const missing = await handleGetLaunchStatus(
    { versionName: 'v9.9' },
    { kvsImpl }
  );
  assert.deepEqual(missing, { ok: false, message: 'Launch not found.' });
});

test('handleListMissingReadiness returns incomplete items, supports department filter, and handles missing launch', async () => {
  const kvsImpl = createMockKvs();
  await seedLaunchData(kvsImpl);

  const allMissing = await handleListMissingReadiness(
    { launchId: 'DEMO:1001' },
    { kvsImpl }
  );
  assert.equal(allMissing.ok, true);
  assert.equal(allMissing.launchId, 'DEMO:1001');
  assert.equal(allMissing.launchName, 'Release v2.0');
  assert.equal(allMissing.missingCount, 2);
  assert.deepEqual(
    allMissing.missingItems.map((i) => `${i.department}:${i.taskType}`),
    ['support:KB article', 'sales:Talk track']
  );

  const supportMissing = await handleListMissingReadiness(
    { projectKey: 'DEMO', versionName: 'Release v2.0', department: 'Support' },
    { kvsImpl }
  );
  assert.equal(supportMissing.ok, true);
  assert.equal(supportMissing.missingCount, 1);
  assert.equal(supportMissing.missingItems[0].department, 'support');
  assert.equal(supportMissing.missingItems[0].taskType, 'KB article');

  const missingLaunch = await handleListMissingReadiness(
    { launchId: 'NOPE:1' },
    { kvsImpl }
  );
  assert.deepEqual(missingLaunch, { ok: false, message: 'Launch not found.' });
});

test('handleCreateMissingGtmTasks creates missing tasks idempotently and handles missing launch', async () => {
  const kvsImpl = createMockKvs();
  await seedLaunchData(kvsImpl);

  let nextIssueNumber = 11;
  const issueCreateCalls = [];
  const requestJira = async (routeObj, init) => {
    const url = routeObj?.value ?? String(routeObj);
    if (url.includes('/rest/api/3/issueLink')) {
      return jsonResponse(201, {});
    }
    if (url.includes('/rest/api/3/issue')) {
      issueCreateCalls.push(JSON.parse(init.body));
      const key = `GTM-${nextIssueNumber++}`;
      return jsonResponse(201, { id: String(nextIssueNumber), key });
    }
    return jsonResponse(404, {});
  };

  const firstRun = await handleCreateMissingGtmTasks(
    { projectKey: 'DEMO', versionName: 'Release v2.0' },
    { requestJira, kvsImpl }
  );
  assert.equal(firstRun.ok, true);
  assert.equal(firstRun.launchId, 'DEMO:1001');
  assert.equal(firstRun.created.length, 2);
  assert.equal(firstRun.skipped.length, 1);
  assert.equal(firstRun.errors.length, 0);
  assert.equal(issueCreateCalls.length, 2);

  const secondRun = await handleCreateMissingGtmTasks(
    { launchId: 'DEMO:1001' },
    { requestJira, kvsImpl }
  );
  assert.equal(secondRun.ok, true);
  assert.equal(secondRun.created.length, 0);
  assert.equal(secondRun.skipped.length, 3);
  assert.equal(issueCreateCalls.length, 2);

  const items = await listReadinessItems('DEMO:1001', kvsImpl);
  assert.ok(items.every((item) => Boolean(item.gtmIssueKey)));

  const missingLaunch = await handleCreateMissingGtmTasks(
    { versionName: 'unknown' },
    { requestJira, kvsImpl }
  );
  assert.deepEqual(missingLaunch, { ok: false, message: 'Launch not found.' });
});

test('handleSaveAssetDraft validates inputs, saves draft content, and handles missing launch', async () => {
  const kvsImpl = createMockKvs();
  await seedLaunchData(kvsImpl);

  const saved = await handleSaveAssetDraft(
    {
      projectKey: 'DEMO',
      versionName: 'release v2.0',
      type: 'faq',
      content: '# Support FAQ\n\nUpdated draft content.',
    },
    { kvsImpl }
  );
  assert.equal(saved.ok, true);
  assert.equal(saved.launchId, 'DEMO:1001');
  assert.equal(saved.asset.type, 'faq');
  assert.equal(saved.asset.status, 'draft');
  assert.match(saved.asset.content, /Updated draft content/);

  const stored = await listAssets('DEMO:1001', kvsImpl);
  assert.equal(stored.length, 1);
  assert.equal(stored[0].type, 'faq');

  const invalidType = await handleSaveAssetDraft(
    { launchId: 'DEMO:1001', type: 'tweet', content: 'Hello' },
    { kvsImpl }
  );
  assert.equal(invalidType.ok, false);
  assert.match(invalidType.message, /type must be one of/);

  const emptyContent = await handleSaveAssetDraft(
    { launchId: 'DEMO:1001', type: 'kb', content: '   ' },
    { kvsImpl }
  );
  assert.equal(emptyContent.ok, false);
  assert.match(emptyContent.message, /content must be a non-empty string/);

  const missingLaunch = await handleSaveAssetDraft(
    { launchId: 'MISSING:1', type: 'kb', content: '# KB' },
    { kvsImpl }
  );
  assert.deepEqual(missingLaunch, { ok: false, message: 'Launch not found.' });
});

test('manifest.yml declares all 4 Rovo actions bound to Launch Copilot and src/index.js exports', () => {
  const raw = fs.readFileSync(path.join(rootDir, 'manifest.yml'), 'utf8');
  const manifest = yaml.load(raw);

  const agent = (manifest.modules?.['rovo:agent'] ?? []).find(
    (a) => a.key === 'launch-copilot-agent'
  );
  assert.ok(agent, 'launch-copilot-agent must be declared');
  assert.deepEqual(agent.actions, [
    'get-launch-status',
    'list-missing-readiness',
    'create-missing-gtm-tasks',
    'save-asset-draft',
  ]);

  const actionsByKey = new Map(
    (manifest.modules?.action ?? []).map((a) => [a.key, a])
  );
  const functionsByKey = new Map(
    (manifest.modules?.function ?? []).map((f) => [f.key, f])
  );

  const expectedBindings = [
    {
      actionKey: 'get-launch-status',
      actionVerb: 'GET',
      fnKey: 'get-launch-status-fn',
      exportName: 'getLaunchStatus',
    },
    {
      actionKey: 'list-missing-readiness',
      actionVerb: 'GET',
      fnKey: 'list-missing-fn',
      exportName: 'listMissingReadiness',
    },
    {
      actionKey: 'create-missing-gtm-tasks',
      actionVerb: 'CREATE',
      fnKey: 'create-gtm-tasks-fn',
      exportName: 'createMissingGtmTasksAction',
    },
    {
      actionKey: 'save-asset-draft',
      actionVerb: 'CREATE',
      fnKey: 'save-asset-draft-fn',
      exportName: 'saveAssetDraft',
    },
  ];

  for (const binding of expectedBindings) {
    const action = actionsByKey.get(binding.actionKey);
    assert.ok(action, `action ${binding.actionKey} must be declared`);
    assert.equal(action.actionVerb, binding.actionVerb);
    assert.equal(action.function, binding.fnKey);

    const fn = functionsByKey.get(binding.fnKey);
    assert.ok(fn, `function ${binding.fnKey} must be declared`);
    assert.equal(fn.handler, `index.${binding.exportName}`);
    assert.equal(typeof indexExports[binding.exportName], 'function');
  }
});
