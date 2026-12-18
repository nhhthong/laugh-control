import test from 'node:test';
import assert from 'node:assert/strict';

import {
  classifyIssueImpact,
  scanLaunchImpact,
  setImpactOverride,
} from '../src/radar/impact.js';
import {
  listImpactItems,
  upsertImpactItem,
  upsertLaunch,
} from '../src/storage/entities.js';
import { saveSettings } from '../src/storage/settings.js';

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

test('classifyIssueImpact maps labels to customerFacing and departments', () => {
  const allowed = ['support', 'sales', 'marketing', 'docs', 'legal'];

  const cf = classifyIssueImpact(
    { fields: { issuetype: { name: 'Task' }, labels: ['customer-facing'] } },
    allowed
  );
  assert.equal(cf.customerFacing, true);
  assert.deepEqual(cf.departments.sort(), ['docs', 'marketing', 'sales', 'support']);
  assert.equal(cf.source, 'rule');

  const pricing = classifyIssueImpact(
    { fields: { issuetype: { name: 'Task' }, labels: ['pricing'] } },
    allowed
  );
  assert.equal(pricing.customerFacing, true);
  assert.deepEqual(pricing.departments.sort(), ['legal', 'marketing', 'sales']);

  const breaking = classifyIssueImpact(
    { fields: { issuetype: { name: 'Task' }, labels: ['breaking-change'] } },
    allowed
  );
  assert.equal(breaking.customerFacing, true);
  assert.deepEqual(breaking.departments.sort(), ['docs', 'sales', 'support']);

  const privacy = classifyIssueImpact(
    { fields: { issuetype: { name: 'Task' }, labels: ['privacy'] } },
    allowed
  );
  assert.equal(privacy.customerFacing, true);
  assert.deepEqual(privacy.departments.sort(), ['docs', 'legal', 'support']);
});

test('classifyIssueImpact maps issue types and Bug rules', () => {
  const allowed = ['support', 'sales', 'marketing', 'docs', 'legal'];

  for (const typeName of ['Story', 'Feature', 'New Feature', 'Improvement']) {
    const res = classifyIssueImpact(
      { fields: { issuetype: { name: typeName }, labels: [] } },
      allowed
    );
    assert.equal(res.customerFacing, true);
    assert.deepEqual(res.departments.sort(), ['docs', 'marketing', 'support']);
  }

  const internalBug = classifyIssueImpact(
    {
      fields: {
        issuetype: { name: 'Bug' },
        labels: [],
        summary: 'Fix internal cache race condition',
      },
    },
    allowed
  );
  assert.equal(internalBug.customerFacing, false);
  assert.deepEqual(internalBug.departments, []);

  const customerBug = classifyIssueImpact(
    {
      fields: {
        issuetype: { name: 'Bug' },
        labels: ['customer-facing'],
        summary: 'Fix login redirect',
      },
    },
    allowed
  );
  assert.equal(customerBug.customerFacing, true);
  assert.ok(customerBug.departments.includes('support'));

  const apiBug = classifyIssueImpact(
    {
      fields: {
        issuetype: { name: 'Bug' },
        labels: [],
        summary: 'Fix API pagination offset',
      },
    },
    allowed
  );
  assert.ok(apiBug.departments.includes('support'));
  assert.ok(apiBug.departments.includes('docs'));
});

test('classifyIssueImpact matches components, keywords, ADF descriptions, and filters by allowedDepartments', () => {
  const issue = {
    fields: {
      issuetype: { name: 'Task' },
      labels: [],
      components: [{ name: 'Billing' }, { name: 'Security' }],
      summary: 'Update onboarding flow',
      description: {
        type: 'doc',
        version: 1,
        content: [
          {
            type: 'paragraph',
            content: [
              { type: 'text', text: 'Includes GDPR compliance and migration guide.' },
            ],
          },
        ],
      },
    },
  };

  const full = classifyIssueImpact(issue, [
    'support',
    'sales',
    'marketing',
    'docs',
    'legal',
  ]);
  assert.equal(full.customerFacing, true);
  assert.deepEqual(full.departments.sort(), ['docs', 'legal', 'sales', 'support']);

  const restricted = classifyIssueImpact(issue, ['legal', 'docs']);
  assert.deepEqual(restricted.departments.sort(), ['docs', 'legal']);

  const nonMatchingWords = classifyIssueImpact(
    {
      fields: {
        issuetype: { name: 'Task' },
        summary: 'Rapid build suite refactor',
      },
    },
    ['support', 'docs', 'marketing']
  );
  assert.equal(nonMatchingWords.customerFacing, false);
  assert.deepEqual(nonMatchingWords.departments, []);
});

test('scanLaunchImpact queries Jira JQL, persists rule items, and preserves manual overrides on re-scan', async () => {
  const kvsImpl = createMockKvs();
  await saveSettings(
    {
      watchedProjects: ['APP'],
      departments: ['support', 'sales', 'docs', 'legal'],
    },
    kvsImpl
  );
  await upsertLaunch(
    {
      launchId: 'APP:101',
      versionId: '101',
      projectKey: 'APP',
      name: 'v1.0',
      status: 'upcoming',
    },
    kvsImpl
  );

  // Pre-existing manual override for APP-2
  await upsertImpactItem(
    {
      launchId: 'APP:101',
      issueKey: 'APP-2',
      customerFacing: false,
      departments: ['legal'],
      source: 'manual',
    },
    kvsImpl
  );

  const requestedUrls = [];
  const requestJira = async (pathArg) => {
    const url = String(pathArg?.value ?? pathArg);
    requestedUrls.push(url);
    return {
      ok: true,
      status: 200,
      async json() {
        return {
          issues: [
            {
              key: 'APP-1',
              fields: {
                summary: 'New pricing tier',
                issuetype: { name: 'Story' },
                labels: ['pricing'],
                components: [],
                description: null,
              },
            },
            {
              key: 'APP-2',
              fields: {
                summary: 'Customer-facing dashboard',
                issuetype: { name: 'Story' },
                labels: ['customer-facing'],
                components: [],
                description: null,
              },
            },
          ],
        };
      },
    };
  };

  const result = await scanLaunchImpact({
    launchId: 'APP:101',
    requestJira,
    kvsImpl,
  });

  assert.equal(requestedUrls.length, 1);
  assert.match(requestedUrls[0], /^\/rest\/api\/3\/search\/jql\?/);
  assert.match(requestedUrls[0], /APP/);
  assert.match(requestedUrls[0], /101/);

  assert.equal(result.launchId, 'APP:101');
  assert.equal(result.items.length, 2);

  const app1 = result.items.find((item) => item.issueKey === 'APP-1');
  assert.equal(app1.customerFacing, true);
  assert.equal(app1.source, 'rule');
  assert.deepEqual(app1.departments.sort(), ['docs', 'legal', 'sales', 'support']);

  const app2 = result.items.find((item) => item.issueKey === 'APP-2');
  assert.equal(app2.customerFacing, false);
  assert.equal(app2.source, 'manual');
  assert.deepEqual(app2.departments, ['legal']);
});

test('setImpactOverride persists manual override and preserves departments when omitted', async () => {
  const kvsImpl = createMockKvs();
  await upsertImpactItem(
    {
      launchId: 'APP:101',
      issueKey: 'APP-9',
      customerFacing: true,
      departments: ['support', 'docs'],
      source: 'rule',
    },
    kvsImpl
  );

  const updated = await setImpactOverride(
    {
      launchId: 'APP:101',
      issueKey: 'APP-9',
      customerFacing: false,
    },
    kvsImpl
  );

  assert.equal(updated.source, 'manual');
  assert.equal(updated.customerFacing, false);
  assert.deepEqual(updated.departments, ['support', 'docs']);

  const stored = await listImpactItems('APP:101', kvsImpl);
  assert.equal(stored.length, 1);
  assert.equal(stored[0].source, 'manual');
});

test('scanLaunchImpact handles missing launch and Jira HTTP errors', async () => {
  const kvsImpl = createMockKvs();

  await assert.rejects(
    () => scanLaunchImpact({ launchId: 'MISSING:1', kvsImpl }),
    /Launch not found: MISSING:1/
  );

  await upsertLaunch(
    {
      launchId: 'APP:500',
      versionId: '500',
      projectKey: 'APP',
      status: 'upcoming',
    },
    kvsImpl
  );

  await assert.rejects(
    () =>
      scanLaunchImpact({
        launchId: 'APP:500',
        kvsImpl,
        requestJira: async () => ({
          ok: false,
          status: 403,
          async text() {
            return 'Forbidden';
          },
        }),
      }),
    /Jira search failed \(403\): Forbidden/
  );
});
