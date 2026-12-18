import test from 'node:test';
import assert from 'node:assert/strict';

import {
  createMissingGtmTasks,
  mapJiraStatusToReadiness,
  syncGtmTaskStatuses,
} from '../src/readiness/tasks.js';
import {
  listReadinessItems,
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

function jsonResponse(status, body) {
  return {
    ok: status >= 200 && status < 300,
    status,
    async json() {
      return body;
    },
    async text() {
      return typeof body === 'string' ? body : JSON.stringify(body);
    },
  };
}

test('mapJiraStatusToReadiness maps done, indeterminate, and fallback statuses', () => {
  assert.equal(mapJiraStatusToReadiness('done', 'Done'), 'done');
  assert.equal(mapJiraStatusToReadiness('DONE', 'Closed'), 'done');
  assert.equal(mapJiraStatusToReadiness('indeterminate', 'In Progress'), 'in-progress');
  assert.equal(mapJiraStatusToReadiness('new', 'To Do'), 'todo');
  assert.equal(mapJiraStatusToReadiness('other', 'Backlog'), 'todo');
  assert.equal(mapJiraStatusToReadiness(null, 'Done'), 'done');
  assert.equal(mapJiraStatusToReadiness(undefined, 'In Progress'), 'in-progress');
  assert.equal(mapJiraStatusToReadiness(undefined, undefined), 'todo');
});

test('createMissingGtmTasks creates Jira tasks, links customer-facing source issues, and is idempotent on re-run', async () => {
  const kvsImpl = createMockKvs();
  await saveSettings(
    {
      gtmProjectKey: 'GTMOPS',
      checklistByDepartment: {
        support: ['FAQ'],
        docs: ['Release docs'],
      },
    },
    kvsImpl
  );

  await upsertLaunch(
    {
      launchId: 'APP:100',
      versionId: '100',
      projectKey: 'APP',
      name: 'v1.0',
      releaseDate: '2026-06-01',
      status: 'upcoming',
    },
    kvsImpl
  );

  await upsertImpactItem(
    {
      launchId: 'APP:100',
      issueKey: 'APP-1',
      customerFacing: true,
      departments: ['support', 'docs'],
      source: 'rule',
    },
    kvsImpl
  );
  await upsertImpactItem(
    {
      launchId: 'APP:100',
      issueKey: 'APP-2',
      customerFacing: true,
      departments: ['support'],
      source: 'manual',
    },
    kvsImpl
  );
  // Internal issue should NOT be linked
  await upsertImpactItem(
    {
      launchId: 'APP:100',
      issueKey: 'APP-3',
      customerFacing: false,
      departments: ['support'],
      source: 'rule',
    },
    kvsImpl
  );

  const issueRequests = [];
  const linkRequests = [];
  let nextIssueNumber = 10;

  const requestJira = async (routeObj, init = {}) => {
    const path = routeObj?.value ?? String(routeObj);
    const body = init.body ? JSON.parse(init.body) : null;
    if (path === '/rest/api/3/issue' && init.method === 'POST') {
      issueRequests.push(body);
      nextIssueNumber += 1;
      return jsonResponse(201, { key: `GTMOPS-${nextIssueNumber}` });
    }
    if (path === '/rest/api/3/issueLink' && init.method === 'POST') {
      linkRequests.push(body);
      return jsonResponse(201, {});
    }
    return jsonResponse(404, { error: 'unexpected route' });
  };

  const firstRun = await createMissingGtmTasks({
    launchId: 'APP:100',
    requestJira,
    kvsImpl,
  });

  assert.equal(firstRun.launchId, 'APP:100');
  assert.equal(firstRun.created.length, 2);
  assert.equal(firstRun.skipped.length, 0);
  assert.equal(firstRun.errors.length, 0);
  assert.equal(issueRequests.length, 2);

  const supportReq = issueRequests.find((r) => r.fields.labels.includes('support'));
  assert.equal(supportReq.fields.project.key, 'GTMOPS');
  assert.equal(supportReq.fields.summary, '[v1.0] support: FAQ');
  assert.equal(supportReq.fields.issuetype.name, 'Task');
  assert.deepEqual(supportReq.fields.labels, ['launch-control', 'support']);
  const supportDescText = supportReq.fields.description.content[0].content[0].text;
  assert.match(supportDescText, /APP-1/);
  assert.match(supportDescText, /APP-2/);
  assert.doesNotMatch(supportDescText, /APP-3/);

  // 2 links for support (APP-1, APP-2) + 1 link for docs (APP-1) = 3 links
  assert.equal(linkRequests.length, 3);
  assert.ok(linkRequests.every((l) => l.type.name === 'Relates'));
  assert.equal(
    linkRequests.some((l) => l.outwardIssue.key === 'APP-3'),
    false
  );

  const storedItems = await listReadinessItems('APP:100', kvsImpl);
  assert.ok(storedItems.every((i) => /^GTMOPS-\d+$/.test(i.gtmIssueKey)));

  // Second run must be idempotent: 0 new issues created, 0 new links
  const secondRun = await createMissingGtmTasks({
    launchId: 'APP:100',
    requestJira,
    kvsImpl,
  });

  assert.equal(secondRun.created.length, 0);
  assert.equal(secondRun.skipped.length, 2);
  assert.equal(secondRun.errors.length, 0);
  assert.equal(issueRequests.length, 2);
  assert.equal(linkRequests.length, 3);
});

test('createMissingGtmTasks ignores issueLink errors gracefully and records issue creation failures', async () => {
  const kvsImpl = createMockKvs();
  await saveSettings(
    {
      gtmProjectKey: 'GTM',
      checklistByDepartment: {
        support: ['FAQ'],
        sales: ['Talk track'],
      },
    },
    kvsImpl
  );

  await upsertLaunch(
    {
      launchId: 'APP:200',
      versionId: '200',
      projectKey: 'APP',
      name: 'v2.0',
      status: 'upcoming',
    },
    kvsImpl
  );

  await upsertImpactItem(
    {
      launchId: 'APP:200',
      issueKey: 'APP-20',
      customerFacing: true,
      departments: ['support', 'sales'],
      source: 'rule',
    },
    kvsImpl
  );

  const requestJira = async (routeObj, init = {}) => {
    const path = routeObj?.value ?? String(routeObj);
    if (path === '/rest/api/3/issue' && init.method === 'POST') {
      const body = JSON.parse(init.body);
      if (body.fields.labels.includes('support')) {
        return jsonResponse(201, { key: 'GTM-50' });
      }
      return jsonResponse(400, { errorMessages: ['Project not found'] });
    }
    if (path === '/rest/api/3/issueLink' && init.method === 'POST') {
      throw new Error('Link type Relates not found');
    }
    return jsonResponse(404, {});
  };

  const result = await createMissingGtmTasks({
    launchId: 'APP:200',
    requestJira,
    kvsImpl,
  });

  assert.equal(result.created.length, 1);
  assert.equal(result.created[0].gtmIssueKey, 'GTM-50');
  assert.deepEqual(result.created[0].linkedIssues, []);
  assert.equal(result.errors.length, 1);
  assert.equal(result.errors[0].department, 'sales');
  assert.equal(result.errors[0].status, 400);

  const items = await listReadinessItems('APP:200', kvsImpl);
  const support = items.find((i) => i.department === 'support');
  const sales = items.find((i) => i.department === 'sales');
  assert.equal(support.gtmIssueKey, 'GTM-50');
  assert.equal(sales.gtmIssueKey, null);
});

test('syncGtmTaskStatuses updates ReadinessItem statuses from Jira and records errors', async () => {
  const kvsImpl = createMockKvs();
  await upsertLaunch(
    {
      launchId: 'APP:300',
      versionId: '300',
      projectKey: 'APP',
      name: 'v3.0',
      status: 'upcoming',
    },
    kvsImpl
  );

  await upsertReadinessItem(
    {
      launchId: 'APP:300',
      department: 'support',
      taskType: 'FAQ',
      gtmIssueKey: 'GTM-101',
      status: 'todo',
    },
    kvsImpl
  );
  await upsertReadinessItem(
    {
      launchId: 'APP:300',
      department: 'sales',
      taskType: 'Talk track',
      gtmIssueKey: 'GTM-102',
      status: 'todo',
    },
    kvsImpl
  );
  await upsertReadinessItem(
    {
      launchId: 'APP:300',
      department: 'docs',
      taskType: 'Release docs',
      gtmIssueKey: 'GTM-103',
      status: 'in-progress',
    },
    kvsImpl
  );
  await upsertReadinessItem(
    {
      launchId: 'APP:300',
      department: 'legal',
      taskType: 'Privacy & pricing review',
      gtmIssueKey: 'GTM-404',
      status: 'todo',
    },
    kvsImpl
  );
  // Item without gtmIssueKey should be ignored
  await upsertReadinessItem(
    {
      launchId: 'APP:300',
      department: 'marketing',
      taskType: 'Customer email',
      gtmIssueKey: null,
      status: 'todo',
    },
    kvsImpl
  );

  const requestJira = async (routeObj) => {
    const path = routeObj?.value ?? String(routeObj);
    if (path === '/rest/api/3/issue/GTM-101?fields=status') {
      return jsonResponse(200, {
        fields: { status: { name: 'Done', statusCategory: { key: 'done' } } },
      });
    }
    if (path === '/rest/api/3/issue/GTM-102?fields=status') {
      return jsonResponse(200, {
        fields: {
          status: { name: 'In Progress', statusCategory: { key: 'indeterminate' } },
        },
      });
    }
    if (path === '/rest/api/3/issue/GTM-103?fields=status') {
      return jsonResponse(200, {
        fields: { status: { name: 'To Do', statusCategory: { key: 'new' } } },
      });
    }
    if (path === '/rest/api/3/issue/GTM-404?fields=status') {
      return jsonResponse(404, { errorMessages: ['Issue Does Not Exist'] });
    }
    return jsonResponse(500, {});
  };

  const syncResult = await syncGtmTaskStatuses({
    launchId: 'APP:300',
    requestJira,
    kvsImpl,
  });

  assert.equal(syncResult.launchId, 'APP:300');
  assert.equal(syncResult.updated.length, 3);
  assert.equal(syncResult.errors.length, 1);
  assert.equal(syncResult.errors[0].gtmIssueKey, 'GTM-404');
  assert.equal(syncResult.errors[0].status, 404);

  const items = await listReadinessItems('APP:300', kvsImpl);
  const byDept = new Map(items.map((i) => [i.department, i]));
  assert.equal(byDept.get('support').status, 'done');
  assert.equal(byDept.get('sales').status, 'in-progress');
  assert.equal(byDept.get('docs').status, 'todo');
  assert.equal(byDept.get('legal').status, 'todo');
  assert.equal(byDept.get('marketing').status, 'todo');
});

test('createMissingGtmTasks and syncGtmTaskStatuses reject missing launch and resolvers are wired', async () => {
  const kvsImpl = createMockKvs();
  await assert.rejects(
    () => createMissingGtmTasks({ launchId: 'APP:missing', kvsImpl }),
    /Launch not found: APP:missing/
  );
  await assert.rejects(
    () => syncGtmTaskStatuses({ launchId: 'APP:missing', kvsImpl }),
    /Launch not found: APP:missing/
  );
  await assert.rejects(
    () => resolverHandler({ call: { functionKey: 'createGtmTasks', payload: {} }, context: {} }),
    /launchId must be a non-empty string/
  );
  await assert.rejects(
    () => resolverHandler({ call: { functionKey: 'syncGtmTasks', payload: {} }, context: {} }),
    /launchId must be a non-empty string/
  );
});
