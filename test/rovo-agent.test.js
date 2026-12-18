import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import yaml from 'js-yaml';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

function loadManifest() {
  const raw = fs.readFileSync(path.join(rootDir, 'manifest.yml'), 'utf8');
  return yaml.load(raw);
}

test('manifest.yml declares app.rovo metadata for Launch Copilot', () => {
  const manifest = loadManifest();
  const rovo = manifest.app?.rovo;
  assert.ok(rovo, 'app.rovo metadata must be declared');
  assert.equal(rovo.tag, 'lcontrol');
  assert.equal(typeof rovo.description, 'string');
  assert.ok(rovo.description.trim().length > 0);
  assert.ok(Array.isArray(rovo.keywords));
  for (const kw of ['launch', 'release', 'gtm']) {
    assert.ok(rovo.keywords.includes(kw), `app.rovo.keywords should include ${kw}`);
  }
});

test('manifest.yml rovo:agent Launch Copilot has grounded prompt, conversationStarters, and all 4 actions', () => {
  const manifest = loadManifest();
  const agent = (manifest.modules?.['rovo:agent'] ?? []).find(
    (a) => a.key === 'launch-copilot-agent'
  );
  assert.ok(agent, 'launch-copilot-agent must be declared');
  assert.equal(agent.name, 'Launch Copilot');
  assert.equal(typeof agent.description, 'string');
  assert.ok(agent.description.trim().length > 0);

  const prompt = agent.prompt;
  assert.equal(typeof prompt, 'string');
  const promptLower = prompt.toLowerCase();

  for (const team of ['support', 'sales', 'marketing', 'docs', 'legal']) {
    assert.match(promptLower, new RegExp(`\\b${team}\\b`), `prompt must cover ${team}`);
  }

  const expectedActions = [
    'get-launch-status',
    'list-missing-readiness',
    'create-missing-gtm-tasks',
    'save-asset-draft',
  ];
  assert.deepEqual(agent.actions, expectedActions);

  for (const actionKey of expectedActions) {
    assert.ok(prompt.includes(actionKey), `prompt must instruct when to call ${actionKey}`);
  }

  assert.match(promptLower, /cite.*issue key|sourceissuekeys/);
  assert.match(promptLower, /never auto-send/);

  assert.ok(Array.isArray(agent.conversationStarters), 'conversationStarters must be an array');
  assert.ok(agent.conversationStarters.length >= 4);
  for (const starter of agent.conversationStarters) {
    assert.equal(typeof starter, 'string');
    assert.ok(starter.trim().length > 0);
  }

  const startersText = agent.conversationStarters.join('\n').toLowerCase();
  assert.match(startersText, /launch|release/);
  assert.match(startersText, /sales/);
  assert.match(startersText, /missing readiness/);
  assert.match(startersText, /gtm tasks/);
  assert.match(startersText, /draft/);

  const declaredActionKeys = new Set((manifest.modules?.action ?? []).map((a) => a.key));
  for (const actionKey of agent.actions) {
    assert.ok(declaredActionKeys.has(actionKey), `action ${actionKey} must exist in modules.action`);
  }
});
