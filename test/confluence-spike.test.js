import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import yaml from 'js-yaml';

import { checkConfluenceAccess } from '../src/spike/confluence-spike.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

test('manifest.yml locks production scopes without Confluence compatibility or scope (D-4, R0.4)', () => {
  const raw = fs.readFileSync(path.join(rootDir, 'manifest.yml'), 'utf8');
  const manifest = yaml.load(raw);

  assert.equal(manifest.app?.compatibility?.jira?.required, true);
  assert.equal(manifest.app?.compatibility?.confluence, undefined);
  assert.equal(manifest.app?.licensing, undefined);
  assert.ok(manifest.app?.rovo?.tag, 'app.rovo metadata must be present');

  const scopes = manifest.permissions?.scopes ?? [];
  assert.ok(
    !scopes.includes('read:confluence-space.summary'),
    'read:confluence-space.summary scope must be removed after D-4'
  );
});

test('checkConfluenceAccess returns ok on 200 response from /wiki/api/v2/spaces?limit=1', async () => {
  let calledUrl = null;
  const result = await checkConfluenceAccess({
    requestConfluence: async (url) => {
      calledUrl = url?.value ?? String(url);
      return {
        status: 200,
        ok: true,
        json: async () => ({ results: [{ id: '1', key: 'ENG' }] }),
      };
    },
  });

  assert.equal(calledUrl, '/wiki/api/v2/spaces?limit=1');
  assert.deepEqual(result, {
    status: 'ok',
    httpStatus: 200,
    message: 'Confluence access succeeded.',
  });
});

test('checkConfluenceAccess returns scope_mismatch_401 on 401 response without throwing', async () => {
  const result = await checkConfluenceAccess({
    requestConfluence: async () => ({
      status: 401,
      ok: false,
      text: async () => 'Unauthorized; scope does not match',
    }),
  });

  assert.equal(result.status, 'scope_mismatch_401');
  assert.equal(result.httpStatus, 401);
  assert.match(result.message, /scope does not match/i);
});

test('checkConfluenceAccess returns scope_mismatch_401 when requestConfluence throws 401 error', async () => {
  const result = await checkConfluenceAccess({
    requestConfluence: async () => {
      const err = new Error('scope does not match');
      err.status = 401;
      throw err;
    },
  });

  assert.equal(result.status, 'scope_mismatch_401');
  assert.equal(result.httpStatus, 401);
  assert.match(result.message, /scope does not match/i);
});

test('checkConfluenceAccess returns unavailable on non-200/non-401 HTTP status', async () => {
  const result = await checkConfluenceAccess({
    requestConfluence: async () => ({
      status: 404,
      ok: false,
      text: async () => 'Not Found',
    }),
  });

  assert.equal(result.status, 'unavailable');
  assert.equal(result.httpStatus, 404);
  assert.equal(result.message, 'Not Found');
});

test('checkConfluenceAccess returns unavailable when Confluence is missing or request throws', async () => {
  const result = await checkConfluenceAccess({
    requestConfluence: async () => {
      throw new Error('Confluence product is not installed on this site');
    },
  });

  assert.equal(result.status, 'unavailable');
  assert.equal(result.httpStatus, null);
  assert.match(result.message, /not installed/i);
});
