import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import yaml from 'js-yaml';

import { lookupLinkedJsmRequests } from '../src/spike/jsm-spike.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

test('manifest.yml declares read:servicedesk-request scope alongside existing scopes', () => {
  const raw = fs.readFileSync(path.join(rootDir, 'manifest.yml'), 'utf8');
  const manifest = yaml.load(raw);

  const scopes = manifest.permissions?.scopes ?? [];
  assert.ok(
    scopes.includes('read:servicedesk-request'),
    'read:servicedesk-request scope must be declared'
  );
  assert.ok(scopes.includes('read:jira-work'));
});

test('lookupLinkedJsmRequests parses linked JSM requests and normalizes organization and reporter', async () => {
  const calledUrls = [];
  const result = await lookupLinkedJsmRequests({
    issueKey: 'REL-10',
    requestJira: async (url) => {
      const urlStr = url?.value ?? String(url);
      calledUrls.push(urlStr);

      if (urlStr === '/rest/api/3/issue/REL-10?fields=issuelinks') {
        return {
          status: 200,
          ok: true,
          json: async () => ({
            fields: {
              issuelinks: [
                { outwardIssue: { key: 'SUP-42' } },
                { inwardIssue: { key: 'SUP-99' } },
              ],
            },
          }),
        };
      }

      if (urlStr === '/rest/servicedeskapi/request/SUP-42') {
        return {
          status: 200,
          ok: true,
          json: async () => ({
            issueKey: 'SUP-42',
            reporter: { displayName: 'Alice Customer', emailAddress: 'alice@acme.com' },
            requestFieldValues: [
              {
                fieldId: 'organizations',
                label: 'Organizations',
                value: [{ id: '1', name: 'Acme Corp' }],
              },
            ],
          }),
        };
      }

      if (urlStr === '/rest/servicedeskapi/request/SUP-99') {
        return {
          status: 200,
          ok: true,
          json: async () => ({
            issueKey: 'SUP-99',
            reporter: { displayName: 'Bob Buyer' },
            organizations: [{ id: '2', name: 'Beta Inc' }, { id: '3', name: 'Gamma LLC' }],
          }),
        };
      }

      return { status: 404, ok: false, text: async () => 'Not Found' };
    },
  });

  assert.deepEqual(calledUrls, [
    '/rest/api/3/issue/REL-10?fields=issuelinks',
    '/rest/servicedeskapi/request/SUP-42',
    '/rest/servicedeskapi/request/SUP-99',
  ]);
  assert.deepEqual(result, {
    status: 'ok',
    requests: [
      {
        requestKey: 'SUP-42',
        organization: 'Acme Corp',
        reporter: 'Alice Customer',
      },
      {
        requestKey: 'SUP-99',
        organization: 'Beta Inc, Gamma LLC',
        reporter: 'Bob Buyer',
      },
    ],
  });
});

test('lookupLinkedJsmRequests returns empty ok list when issue has no linked issues', async () => {
  const result = await lookupLinkedJsmRequests({
    issueKey: 'REL-11',
    requestJira: async () => ({
      status: 200,
      ok: true,
      json: async () => ({ fields: { issuelinks: [] } }),
    }),
  });

  assert.deepEqual(result, {
    status: 'ok',
    requests: [],
  });
});

test('lookupLinkedJsmRequests returns unavailable when JSM returns 403', async () => {
  const result = await lookupLinkedJsmRequests({
    issueKey: 'REL-12',
    requestJira: async (url) => {
      const urlStr = url?.value ?? String(url);
      if (urlStr.startsWith('/rest/api/3/issue/')) {
        return {
          status: 200,
          ok: true,
          json: async () => ({
            fields: { issuelinks: [{ outwardIssue: { key: 'SUP-1' } }] },
          }),
        };
      }
      return {
        status: 403,
        ok: false,
        text: async () => 'Forbidden: JSM scope not permitted',
      };
    },
  });

  assert.equal(result.status, 'unavailable');
  assert.deepEqual(result.requests, []);
  assert.match(result.message, /403|Forbidden/i);
});

test('lookupLinkedJsmRequests returns unavailable when JSM returns 404 (not installed)', async () => {
  const result = await lookupLinkedJsmRequests({
    issueKey: 'REL-13',
    requestJira: async (url) => {
      const urlStr = url?.value ?? String(url);
      if (urlStr.startsWith('/rest/api/3/issue/')) {
        return {
          status: 200,
          ok: true,
          json: async () => ({
            fields: { issuelinks: [{ outwardIssue: { key: 'SUP-2' } }] },
          }),
        };
      }
      return {
        status: 404,
        ok: false,
        text: async () => 'Not Found',
      };
    },
  });

  assert.equal(result.status, 'unavailable');
  assert.deepEqual(result.requests, []);
  assert.match(result.message, /Not Found/i);
});

test('lookupLinkedJsmRequests returns unavailable when requestJira throws', async () => {
  const result = await lookupLinkedJsmRequests({
    issueKey: 'REL-14',
    requestJira: async (url) => {
      const urlStr = url?.value ?? String(url);
      if (urlStr.startsWith('/rest/api/3/issue/')) {
        return {
          status: 200,
          ok: true,
          json: async () => ({
            fields: { issuelinks: [{ outwardIssue: { key: 'SUP-3' } }] },
          }),
        };
      }
      throw new Error('Jira Service Management is not installed on this site');
    },
  });

  assert.equal(result.status, 'unavailable');
  assert.deepEqual(result.requests, []);
  assert.match(result.message, /not installed/i);
});

test('lookupLinkedJsmRequests sanitizes raw HTML error pages from non-JSM sites', async () => {
  const result = await lookupLinkedJsmRequests({
    issueKey: 'SCRUM-7',
    requestJira: async (url) => {
      const urlStr = url?.value ?? String(url);
      if (urlStr.startsWith('/rest/api/3/issue/')) {
        return {
          status: 200,
          ok: true,
          json: async () => ({
            fields: { issuelinks: [{ outwardIssue: { key: 'SCRUM-12' } }] },
          }),
        };
      }
      return {
        status: 404,
        ok: false,
        text: async () =>
          '<!DOCTYPE html><html><head><title>Error</title></head><body>Encountered a null error</body></html>',
      };
    },
  });

  assert.equal(result.status, 'unavailable');
  assert.doesNotMatch(result.message, /<html|<!DOCTYPE/i);
  assert.match(result.message, /Jira Service Management is unavailable on this site \(HTTP 404\)/i);
});
