import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import yaml from 'js-yaml';

import { handleVersionEvent } from '../src/triggers/version.js';
import { handleGetLaunchStatus } from '../src/rovo/actions.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

test('manifest.yml declares required modules, app.rovo, scopes, and no licensing', () => {
  const raw = fs.readFileSync(path.join(rootDir, 'manifest.yml'), 'utf8');
  const manifest = yaml.load(raw);

  assert.ok(manifest.app?.id, 'app.id must be defined');
  assert.ok(manifest.app?.rovo, 'app.rovo metadata must be defined');
  assert.equal(manifest.licensing, undefined, 'licensing block must not be present');

  const globalPages = manifest.modules?.['jira:globalPage'] ?? [];
  assert.ok(globalPages.length >= 1, 'jira:globalPage module must be declared');

  const triggers = manifest.modules?.trigger ?? [];
  const triggerEvents = triggers.flatMap((t) => t.events ?? []);
  for (const requiredEvent of [
    'avi:jira:created:version',
    'avi:jira:updated:version',
    'avi:jira:released:version',
  ]) {
    assert.ok(
      triggerEvents.includes(requiredEvent),
      `trigger must include ${requiredEvent}`
    );
  }

  const agents = manifest.modules?.['rovo:agent'] ?? [];
  assert.ok(
    agents.some((a) => a.name === 'Launch Copilot'),
    'rovo:agent "Launch Copilot" must be declared'
  );

  const actions = manifest.modules?.action ?? [];
  assert.ok(actions.length >= 1, 'action module must be declared');

  const scopes = manifest.permissions?.scopes ?? [];
  for (const requiredScope of [
    'read:jira-work',
    'write:jira-work',
    'read:jira-user',
    'storage:app',
  ]) {
    assert.ok(scopes.includes(requiredScope), `scope ${requiredScope} must be declared`);
  }
});

test('version trigger ignores selfGenerated = true', async () => {
  const result = await handleVersionEvent(
    {
      eventType: 'avi:jira:updated:version',
      selfGenerated: true,
      version: { id: '10001', name: 'v1.0', projectKey: 'DEMO' },
    },
    { cloudId: 'cloud-1' },
    { watchedProjects: ['DEMO'] }
  );

  assert.equal(result.ignored, true);
  assert.equal(result.reason, 'selfGenerated');
});

test('version trigger ignores projects outside watchedProjects', async () => {
  const result = await handleVersionEvent(
    {
      eventType: 'avi:jira:created:version',
      selfGenerated: false,
      version: { id: '10002', name: 'v2.0', projectKey: 'OTHER' },
    },
    { cloudId: 'cloud-1' },
    { watchedProjects: ['DEMO'] }
  );

  assert.equal(result.ignored, true);
  assert.equal(result.reason, 'unwatchedProject');
  assert.equal(result.projectKey, 'OTHER');
});

test('version trigger processes watched project events when not selfGenerated', async () => {
  const result = await handleVersionEvent(
    {
      eventType: 'avi:jira:released:version',
      selfGenerated: false,
      version: { id: '10003', name: 'v1.2', projectKey: 'DEMO' },
    },
    { cloudId: 'cloud-1' },
    { watchedProjects: ['DEMO'] }
  );

  assert.equal(result.ignored, false);
  assert.equal(result.processed, true);
  assert.equal(result.projectKey, 'DEMO');
  assert.equal(result.versionName, 'v1.2');
});

test('Rovo action returns structured launch status', async () => {
  const store = new Map();
  const kvsImpl = {
    async get(key) {
      return store.has(key) ? store.get(key) : undefined;
    },
    async set(key, value) {
      store.set(key, value);
    },
  };

  const result = await handleGetLaunchStatus(
    {
      projectKey: 'DEMO',
      versionName: 'v1.2',
    },
    { kvsImpl }
  );

  assert.equal(result.ok, false);
  assert.equal(result.message, 'Launch not found.');
});
