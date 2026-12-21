import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

import {
  DEMO_ISSUES,
  DEMO_LABEL,
  DEMO_META_KEY,
  DEMO_VERSIONS,
  resetDemoData,
  resolveTargetProject,
  seedDemoData,
} from '../src/demo/seeder.js';
import {
  getLaunch,
  listAssets,
  listImpactItems,
  listLaunches,
  listReadinessItems,
  upsertLaunch,
} from '../src/storage/entities.js';
import { getSettings, saveSettings } from '../src/storage/settings.js';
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

function createFakeJira({ projects = [{ id: '10000', key: 'ENG' }] } = {}) {
  const projectMap = new Map(projects.map((p) => [p.key, p]));
  const versions = [];
  const issues = [];
  let nextVersionId = 1001;
  let nextIssueNum = 1;
  const stats = {
    createdVersions: 0,
    createdIssues: 0,
    deletedIssues: 0,
    deletedVersions: 0,
  };

  const requestJira = async (routeObj, init = {}) => {
    const rawPath = routeObj?.value ?? String(routeObj);
    const method = (init.method ?? 'GET').toUpperCase();
    const body = init.body ? JSON.parse(init.body) : null;

    if (method === 'GET' && rawPath.startsWith('/rest/api/3/project/search')) {
      return jsonResponse(200, { values: [...projectMap.values()] });
    }

    const projectVersionsMatch = rawPath.match(
      /^\/rest\/api\/3\/project\/([^/]+)\/versions$/
    );
    if (method === 'GET' && projectVersionsMatch) {
      const projKey = decodeURIComponent(projectVersionsMatch[1]);
      const proj = projectMap.get(projKey);
      if (!proj) {
        return jsonResponse(404, { errorMessages: ['Project not found'] });
      }
      return jsonResponse(
        200,
        versions.filter((v) => String(v.projectId) === String(proj.id))
      );
    }

    const projectMatch = rawPath.match(/^\/rest\/api\/3\/project\/([^/?]+)$/);
    if (method === 'GET' && projectMatch) {
      const projKey = decodeURIComponent(projectMatch[1]);
      const proj = projectMap.get(projKey);
      if (!proj) {
        return jsonResponse(404, { errorMessages: ['Project not found'] });
      }
      return jsonResponse(200, proj);
    }

    if (method === 'POST' && rawPath === '/rest/api/3/version') {
      const created = {
        id: String(nextVersionId++),
        name: body.name,
        projectId: body.projectId,
        releaseDate: body.releaseDate,
        description: body.description,
        released: false,
        archived: false,
      };
      versions.push(created);
      stats.createdVersions += 1;
      return jsonResponse(201, created);
    }

    const deleteVersionMatch = rawPath.match(/^\/rest\/api\/3\/version\/([^/]+)$/);
    if (method === 'DELETE' && deleteVersionMatch) {
      const versionId = decodeURIComponent(deleteVersionMatch[1]);
      const idx = versions.findIndex((v) => String(v.id) === versionId);
      if (idx === -1) {
        return jsonResponse(404, { errorMessages: ['Version not found'] });
      }
      versions.splice(idx, 1);
      stats.deletedVersions += 1;
      return jsonResponse(204, '');
    }

    if (method === 'POST' && rawPath === '/rest/api/3/issue') {
      const projKey = body.fields.project.key;
      const key = `${projKey}-${nextIssueNum++}`;
      const issue = {
        id: String(10000 + nextIssueNum),
        key,
        fields: {
          project: { key: projKey },
          summary: body.fields.summary,
          description: body.fields.description,
          issuetype: body.fields.issuetype,
          fixVersions: body.fields.fixVersions ?? [],
          labels: body.fields.labels ?? [],
          components: [],
        },
      };
      issues.push(issue);
      stats.createdIssues += 1;
      return jsonResponse(201, { id: issue.id, key: issue.key });
    }

    const deleteIssueMatch = rawPath.match(/^\/rest\/api\/3\/issue\/([^/]+)$/);
    if (method === 'DELETE' && deleteIssueMatch) {
      const issueKey = decodeURIComponent(deleteIssueMatch[1]);
      const idx = issues.findIndex((i) => i.key === issueKey);
      if (idx === -1) {
        return jsonResponse(404, { errorMessages: ['Issue not found'] });
      }
      issues.splice(idx, 1);
      stats.deletedIssues += 1;
      return jsonResponse(204, '');
    }

    if (method === 'GET' && rawPath.startsWith('/rest/api/3/search/jql')) {
      const url = new URL(`https://example.atlassian.net${rawPath}`);
      const jql = url.searchParams.get('jql') ?? '';

      let matched = [...issues];
      const projectJql = jql.match(/project\s*=\s*"([^"]+)"/i);
      if (projectJql) {
        matched = matched.filter((i) => i.fields.project.key === projectJql[1]);
      }

      const labelJql = jql.match(/labels\s*=\s*"([^"]+)"/i);
      if (labelJql) {
        matched = matched.filter((i) => i.fields.labels.includes(labelJql[1]));
      }

      const fixVersionJql = jql.match(/fixVersion\s*=\s*"([^"]+)"/i);
      if (fixVersionJql) {
        matched = matched.filter((i) =>
          i.fields.fixVersions.some((fv) => String(fv.id) === fixVersionJql[1])
        );
      }

      const issueKeysJql = jql.match(/issueKey\s+in\s*\(([^)]+)\)/i);
      if (issueKeysJql) {
        const keys = [...issueKeysJql[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]);
        const keySet = new Set(keys);
        matched = matched.filter((i) => keySet.has(i.key));
      }

      return jsonResponse(200, { issues: matched, isLast: true });
    }

    return jsonResponse(404, { errorMessages: [`Unhandled route: ${method} ${rawPath}`] });
  };

  return { requestJira, versions, issues, stats };
}

test('resolveTargetProject resolves explicit, watched, or searched project and falls back gtmProjectKey on single-project sites', async () => {
  const kvsImpl = createMockKvs();
  const jira = createFakeJira({ projects: [{ id: '10042', key: 'SOLO' }] });

  // No watchedProjects and default gtmProjectKey ('GTM') does not exist -> falls back to SOLO
  const discovered = await resolveTargetProject({
    requestJira: jira.requestJira,
    kvsImpl,
  });
  assert.deepEqual(discovered, {
    id: '10042',
    key: 'SOLO',
    gtmProjectKey: 'SOLO',
  });

  // When a separate GTM project exists, it is preserved
  const multiJira = createFakeJira({
    projects: [
      { id: '10001', key: 'ENG' },
      { id: '10002', key: 'GTM' },
    ],
  });
  await saveSettings({ watchedProjects: ['ENG'], gtmProjectKey: 'GTM' }, kvsImpl);
  const resolvedMulti = await resolveTargetProject({
    requestJira: multiJira.requestJira,
    kvsImpl,
  });
  assert.deepEqual(resolvedMulti, {
    id: '10001',
    key: 'ENG',
    gtmProjectKey: 'GTM',
  });

  // No projects on site -> clear error
  const emptyJira = createFakeJira({ projects: [] });
  await assert.rejects(
    () => resolveTargetProject({ requestJira: emptyJira.requestJira, kvsImpl }),
    /No accessible Jira project found/
  );
});

test('seedDemoData creates 2 versions, lc-demo issues, and KVS Launches/Impacts/Readiness/Assets, and is idempotent on repeat run', async () => {
  const kvsImpl = createMockKvs();
  const jira = createFakeJira({ projects: [{ id: '10010', key: 'ENG' }] });
  const now = new Date('2026-06-01T12:00:00.000Z');

  const first = await seedDemoData({
    requestJira: jira.requestJira,
    kvsImpl,
    now,
  });

  assert.equal(first.ok, true);
  assert.equal(first.projectKey, 'ENG');
  assert.equal(first.gtmProjectKey, 'ENG');
  assert.deepEqual(first.createdVersions, ['v2.4.0', 'v2.5.0']);
  assert.deepEqual(first.existingVersions, []);
  assert.equal(first.createdIssues.length, DEMO_ISSUES.length);
  assert.deepEqual(first.skippedIssues, []);
  assert.equal(first.launchIds.length, DEMO_VERSIONS.length);

  // Verify release dates (T+5d and T+12d)
  const byName = new Map(jira.versions.map((v) => [v.name, v]));
  assert.equal(byName.get('v2.4.0').releaseDate, '2026-06-06');
  assert.equal(byName.get('v2.5.0').releaseDate, '2026-06-13');

  // Verify all demo issues carry lc-demo and cover required impact labels
  const allLabels = new Set();
  for (const issue of jira.issues) {
    assert.ok(issue.fields.labels.includes(DEMO_LABEL));
    for (const label of issue.fields.labels) {
      allLabels.add(label);
    }
  }
  for (const requiredLabel of ['customer-facing', 'pricing', 'breaking-change', 'privacy']) {
    assert.ok(allLabels.has(requiredLabel), `Missing label ${requiredLabel}`);
  }

  // Verify Settings updated
  const settings = await getSettings(kvsImpl);
  assert.ok(settings.watchedProjects.includes('ENG'));
  assert.equal(settings.gtmProjectKey, 'ENG');

  // Verify Launches, Impacts (all 5 depts), Readiness, and Assets (including legal-note)
  const launches = await listLaunches(kvsImpl);
  assert.equal(launches.length, 2);

  const departmentsSeen = new Set();
  for (const launchId of first.launchIds) {
    const impacts = await listImpactItems(launchId, kvsImpl);
    assert.ok(impacts.length > 0);
    for (const impact of impacts) {
      for (const dept of impact.departments) {
        departmentsSeen.add(dept);
      }
    }

    const readiness = await listReadinessItems(launchId, kvsImpl);
    assert.ok(readiness.length > 0);

    const assets = await listAssets(launchId, kvsImpl);
    const assetTypes = new Set(assets.map((a) => a.type));
    for (const expectedType of ['faq', 'kb', 'talk-track', 'email', 'brief', 'legal-note']) {
      assert.ok(assetTypes.has(expectedType), `Missing asset ${expectedType} for ${launchId}`);
    }
  }
  assert.deepEqual(
    [...departmentsSeen].sort(),
    ['docs', 'legal', 'marketing', 'sales', 'support']
  );

  // Verify demo meta persisted
  const meta = await kvsImpl.get(DEMO_META_KEY);
  assert.equal(meta.projectKey, 'ENG');
  assert.equal(meta.versionIds.length, 2);
  assert.deepEqual(meta.launchIds, first.launchIds);

  // Second run: idempotent (0 duplicates)
  const second = await seedDemoData({
    requestJira: jira.requestJira,
    kvsImpl,
    now,
  });

  assert.equal(second.ok, true);
  assert.deepEqual(second.createdVersions, []);
  assert.deepEqual(second.existingVersions, ['v2.4.0', 'v2.5.0']);
  assert.deepEqual(second.createdIssues, []);
  assert.equal(second.skippedIssues.length, DEMO_ISSUES.length);
  assert.deepEqual(second.launchIds, first.launchIds);
  assert.equal(jira.stats.createdVersions, 2);
  assert.equal(jira.stats.createdIssues, DEMO_ISSUES.length);
  assert.equal((await listLaunches(kvsImpl)).length, 2);
});

test('resetDemoData deletes lc-demo issues, demo versions, and demo KVS state cleanly and is idempotent on repeat run', async () => {
  const kvsImpl = createMockKvs();
  const jira = createFakeJira({ projects: [{ id: '10010', key: 'ENG' }] });
  const now = new Date('2026-06-01T12:00:00.000Z');

  // Seed a non-demo Launch to ensure reset preserves non-demo KVS records
  await upsertLaunch(
    {
      launchId: 'OTHER:999',
      versionId: '999',
      projectKey: 'OTHER',
      name: 'v1.0.0',
      releaseDate: '2026-07-01',
      status: 'upcoming',
    },
    kvsImpl
  );

  const seeded = await seedDemoData({
    requestJira: jira.requestJira,
    kvsImpl,
    now,
  });
  assert.equal((await listLaunches(kvsImpl)).length, 3);

  const firstReset = await resetDemoData({
    requestJira: jira.requestJira,
    kvsImpl,
  });

  assert.equal(firstReset.ok, true);
  assert.equal(firstReset.deletedIssues.length, DEMO_ISSUES.length);
  assert.equal(firstReset.deletedVersions.length, DEMO_VERSIONS.length);
  assert.deepEqual(firstReset.removedLaunches, seeded.launchIds);
  assert.equal(jira.issues.length, 0);
  assert.equal(jira.versions.length, 0);
  assert.equal(await kvsImpl.get(DEMO_META_KEY), undefined);

  // Demo KVS records removed, non-demo launch preserved
  for (const launchId of seeded.launchIds) {
    assert.equal(await getLaunch(launchId, kvsImpl), null);
    assert.deepEqual(await listImpactItems(launchId, kvsImpl), []);
    assert.deepEqual(await listReadinessItems(launchId, kvsImpl), []);
    assert.deepEqual(await listAssets(launchId, kvsImpl), []);
  }
  const remainingLaunches = await listLaunches(kvsImpl);
  assert.equal(remainingLaunches.length, 1);
  assert.equal(remainingLaunches[0].launchId, 'OTHER:999');

  // Second reset when nothing is seeded: 0 errors, empty arrays
  const secondReset = await resetDemoData({
    requestJira: jira.requestJira,
    kvsImpl,
  });
  assert.deepEqual(secondReset, {
    ok: true,
    deletedIssues: [],
    deletedVersions: [],
    removedLaunches: [],
  });
});

test('resolverHandler wires seedDemoData and resetDemoData without forwarding kvsImpl or requestJira from payload', async () => {
  let injectedKvsCalled = false;
  let injectedJiraCalled = false;
  const injectedKvs = {
    async get() {
      injectedKvsCalled = true;
      return undefined;
    },
    async set() {
      injectedKvsCalled = true;
    },
  };
  const injectedJira = async () => {
    injectedJiraCalled = true;
    return jsonResponse(200, {});
  };

  for (const fnKey of ['seedDemoData', 'resetDemoData']) {
    let err;
    try {
      await resolverHandler({
        call: {
          functionKey: fnKey,
          payload: {
            projectKey: 'ENG',
            gtmProjectKey: 'GTM',
            kvsImpl: injectedKvs,
            requestJira: injectedJira,
          },
        },
        context: {},
      });
    } catch (caught) {
      err = caught;
    }
    // Fails inside Forge runtime (not "No handler found"), proving resolver is wired
    assert.ok(err, `Expected Forge runtime error outside tunnel for ${fnKey}`);
    assert.doesNotMatch(err.message, /No handler found/i);
  }

  assert.equal(injectedKvsCalled, false);
  assert.equal(injectedJiraCalled, false);
});

test('global-page.jsx exports DEMO_RESOLVERS and wires Seed/Reset Demo Data controls with board and settings refresh', async () => {
  const testDir = path.dirname(fileURLToPath(import.meta.url));
  const globalPagePath = path.resolve(testDir, '../src/ui/global-page.jsx');
  const source = await readFile(globalPagePath, 'utf8');

  const resolversMatch = source.match(
    /export const DEMO_RESOLVERS\s*=\s*\{([\s\S]*?)\};/
  );
  assert.ok(resolversMatch, 'Expected DEMO_RESOLVERS export in global-page.jsx');
  assert.match(resolversMatch[1], /seedDemoData:\s*'seedDemoData'/);
  assert.match(resolversMatch[1], /resetDemoData:\s*'resetDemoData'/);

  assert.match(source, /invoke\(DEMO_RESOLVERS\.seedDemoData\)/);
  assert.match(source, /invoke\(DEMO_RESOLVERS\.resetDemoData\)/);
  assert.match(source, /refreshBoard\(\)/);
  assert.match(source, /refreshSettings\(\)/);
  assert.match(source, /Seed Demo Data/);
  assert.match(source, /Reset Demo Data/);
  assert.match(source, /Demo Data \(F10\)/);
});
