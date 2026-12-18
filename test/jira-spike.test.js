import test from 'node:test';
import assert from 'node:assert/strict';

import {
  createGtmSpikeTask,
  recordVersionSpikeEvent,
  getVersionSpikeLog,
  VERSION_SPIKE_LOG_KEY,
} from '../src/spike/jira-spike.js';
import { handleVersionEvent } from '../src/triggers/version.js';

function createMemoryStorage() {
  const store = new Map();
  return {
    async get(key) {
      return store.get(key);
    },
    async set(key, value) {
      store.set(key, value);
    },
  };
}

test('createGtmSpikeTask posts to /rest/api/3/issue and returns issueKey on success', async () => {
  let capturedCall = null;
  const mockRequestJira = async (path, init) => {
    capturedCall = { path, init };
    return {
      ok: true,
      status: 201,
      async json() {
        return { id: '10100', key: 'GTM-42' };
      },
    };
  };

  const result = await createGtmSpikeTask({
    summary: 'Spike GTM task',
    description: 'Verify app permissions',
    requestJira: mockRequestJira,
  });

  assert.equal(result.ok, true);
  assert.equal(result.issueKey, 'GTM-42');
  assert.equal(result.status, 201);
  assert.equal(capturedCall.path?.value_ ?? capturedCall.path, '/rest/api/3/issue');
  assert.equal(capturedCall.init.method, 'POST');

  const body = JSON.parse(capturedCall.init.body);
  assert.equal(body.fields.project.key, 'GTM');
  assert.equal(body.fields.summary, 'Spike GTM task');
  assert.equal(body.fields.issuetype.name, 'Task');
});

test('createGtmSpikeTask returns error details when Jira API returns non-ok status', async () => {
  const mockRequestJira = async () => ({
    ok: false,
    status: 403,
    async text() {
      return 'Forbidden: missing write:jira-work scope';
    },
  });

  const result = await createGtmSpikeTask({ requestJira: mockRequestJira });

  assert.equal(result.ok, false);
  assert.equal(result.issueKey, null);
  assert.equal(result.status, 403);
  assert.match(result.error, /Forbidden/);
});

test('createGtmSpikeTask handles thrown network errors gracefully', async () => {
  const mockRequestJira = async () => {
    throw new Error('Network failure');
  };

  const result = await createGtmSpikeTask({ requestJira: mockRequestJira });

  assert.equal(result.ok, false);
  assert.equal(result.issueKey, null);
  assert.equal(result.status, 0);
  assert.equal(result.error, 'Network failure');
});

test('recordVersionSpikeEvent and getVersionSpikeLog store eventType, versionId, selfGenerated, and timestamp', async () => {
  const memStorage = createMemoryStorage();

  const first = await recordVersionSpikeEvent(
    {
      eventType: 'avi:jira:updated:version',
      selfGenerated: true,
      version: { id: '20001', name: 'v2.0', projectKey: 'DEMO' },
    },
    memStorage
  );

  const second = await recordVersionSpikeEvent(
    {
      eventType: 'avi:jira:released:version',
      selfGenerated: false,
      version: { id: '20002', name: 'v2.1', projectKey: 'DEMO' },
    },
    memStorage
  );

  assert.equal(first.eventType, 'avi:jira:updated:version');
  assert.equal(first.versionId, '20001');
  assert.equal(first.selfGenerated, true);
  assert.ok(Date.parse(first.receivedAt) > 0);

  const log = await getVersionSpikeLog(memStorage);
  assert.equal(log.length, 2);
  assert.equal(log[0].versionId, '20001');
  assert.equal(log[1].versionId, '20002');
  assert.equal(log[1].selfGenerated, false);

  const raw = await memStorage.get(VERSION_SPIKE_LOG_KEY);
  assert.equal(raw.length, 2);
});

test('handleVersionEvent records incoming events to spikeStorage even when selfGenerated is true', async () => {
  const memStorage = createMemoryStorage();

  const ignoredResult = await handleVersionEvent(
    {
      eventType: 'avi:jira:updated:version',
      selfGenerated: true,
      version: { id: '30001', name: 'v3.0', projectKey: 'DEMO' },
    },
    { cloudId: 'cloud-1' },
    { watchedProjects: ['DEMO'], spikeStorage: memStorage }
  );

  assert.equal(ignoredResult.ignored, true);
  assert.equal(ignoredResult.reason, 'selfGenerated');

  const log = await getVersionSpikeLog(memStorage);
  assert.equal(log.length, 1);
  assert.equal(log[0].eventType, 'avi:jira:updated:version');
  assert.equal(log[0].versionId, '30001');
  assert.equal(log[0].selfGenerated, true);
});
