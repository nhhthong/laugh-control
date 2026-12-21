import test from 'node:test';
import assert from 'node:assert/strict';

import {
  deleteLaunch,
  listAffectedRequests,
  REPLY_STATUSES,
  upsertAffectedRequest,
  upsertImpactItem,
  upsertLaunch,
} from '../src/storage/entities.js';
import {
  approveCustomerReply,
  buildFixedReplyDraft,
  groupRequestsByOrganization,
  scanAffectedCustomers,
} from '../src/jsm/affected-customers.js';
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

function makeJsonResponse(status, body) {
  return {
    status,
    ok: status >= 200 && status < 300,
    async json() {
      return body;
    },
    async text() {
      return typeof body === 'string' ? body : JSON.stringify(body);
    },
  };
}

test('AffectedRequest repository supports idempotent upsert, listing, validation, and deleteLaunch cleanup', async () => {
  const kvsImpl = createMockKvs();
  assert.deepEqual(REPLY_STATUSES, ['draft', 'approved']);

  await upsertLaunch(
    { launchId: 'CORE:10', name: 'v1.0', status: 'upcoming' },
    kvsImpl
  );

  const first = await upsertAffectedRequest(
    {
      launchId: 'CORE:10',
      requestKey: 'SUP-1',
      organization: 'Acme Corp',
      reporter: 'Alice',
      sourceIssueKeys: ['CORE-1'],
      replyDraft: 'Initial draft',
    },
    kvsImpl
  );
  assert.equal(first.replyStatus, 'draft');
  assert.equal(first.organization, 'Acme Corp');
  assert.deepEqual(first.sourceIssueKeys, ['CORE-1']);

  const updated = await upsertAffectedRequest(
    {
      launchId: 'CORE:10',
      requestKey: 'SUP-1',
      sourceIssueKeys: ['CORE-1', 'CORE-2'],
      replyStatus: 'approved',
    },
    kvsImpl
  );
  assert.equal(updated.organization, 'Acme Corp');
  assert.equal(updated.reporter, 'Alice');
  assert.equal(updated.replyDraft, 'Initial draft');
  assert.equal(updated.replyStatus, 'approved');
  assert.deepEqual(updated.sourceIssueKeys, ['CORE-1', 'CORE-2']);

  const listed = await listAffectedRequests('CORE:10', kvsImpl);
  assert.equal(listed.length, 1);
  assert.equal(listed[0].requestKey, 'SUP-1');

  await assert.rejects(
    () =>
      upsertAffectedRequest(
        { launchId: 'CORE:10', requestKey: 'SUP-2', replyStatus: 'sent' },
        kvsImpl
      ),
    /replyStatus must be one of: draft, approved/
  );
  await assert.rejects(
    () =>
      upsertAffectedRequest(
        { launchId: 'CORE:10', requestKey: 'SUP-2', replyDraft: 123 },
        kvsImpl
      ),
    /replyDraft must be a string/
  );

  const deleted = await deleteLaunch('CORE:10', kvsImpl);
  assert.equal(deleted, true);
  assert.deepEqual(await listAffectedRequests('CORE:10', kvsImpl), []);
  assert.equal(kvsImpl.store.has('affected-request:CORE:10:SUP-1'), false);
  assert.equal(kvsImpl.store.has('affected-request:index:CORE:10'), false);
});

test('groupRequestsByOrganization groups by org, maps null to Unassigned, and sorts by count desc then name asc', () => {
  const groups = groupRequestsByOrganization([
    { requestKey: 'SUP-3', organization: null },
    { requestKey: 'SUP-2', organization: 'Beta Inc' },
    { requestKey: 'SUP-4', organization: 'Acme Corp' },
    { requestKey: 'SUP-1', organization: 'Acme Corp' },
    { requestKey: 'SUP-5', organization: '   ' },
  ]);

  assert.equal(groups.length, 3);
  assert.equal(groups[0].organization, 'Acme Corp');
  assert.equal(groups[0].count, 2);
  assert.deepEqual(
    groups[0].requests.map((r) => r.requestKey),
    ['SUP-1', 'SUP-4']
  );

  assert.equal(groups[1].organization, 'Unassigned');
  assert.equal(groups[1].count, 2);
  assert.deepEqual(
    groups[1].requests.map((r) => r.requestKey),
    ['SUP-3', 'SUP-5']
  );

  assert.equal(groups[2].organization, 'Beta Inc');
  assert.equal(groups[2].count, 1);
});

test('buildFixedReplyDraft produces deterministic draft citing launchName, releaseDate, requestKey, and sourceIssueKeys', () => {
  const draft = buildFixedReplyDraft({
    launchName: 'v2.0 GA',
    releaseDate: '2026-06-01',
    requestKey: 'SUP-101',
    organization: 'Acme Corp',
    sourceIssueKeys: ['CORE-1', 'CORE-2', 'CORE-1'],
  });

  assert.match(draft, /Hi Acme Corp team,/);
  assert.match(draft, /SUP-101/);
  assert.match(draft, /v2\.0 GA/);
  assert.match(draft, /2026-06-01/);
  assert.match(draft, /\[CORE-1\], \[CORE-2\]/);
  assert.match(draft, /Draft reply/i);
});

test('scanAffectedCustomers deduplicates requests, merges sourceIssueKeys, groups by org, and preserves approved replies on re-scan', async () => {
  const kvsImpl = createMockKvs();
  await upsertLaunch(
    {
      launchId: 'CORE:200',
      versionId: '200',
      projectKey: 'CORE',
      name: 'v2.0 GA',
      releaseDate: '2026-07-01',
      status: 'upcoming',
    },
    kvsImpl
  );
  await upsertImpactItem(
    {
      launchId: 'CORE:200',
      issueKey: 'CORE-1',
      customerFacing: true,
      departments: ['support'],
    },
    kvsImpl
  );
  await upsertImpactItem(
    {
      launchId: 'CORE:200',
      issueKey: 'CORE-2',
      customerFacing: true,
      departments: ['support'],
    },
    kvsImpl
  );

  const mockRequestJira = async (routePath) => {
    const url = routePath?.value ?? String(routePath);
    if (url.includes('/rest/api/3/issue/CORE-1')) {
      return makeJsonResponse(200, {
        fields: {
          issuelinks: [
            { outwardIssue: { key: 'SUP-10' } },
            { inwardIssue: { key: 'SUP-11' } },
          ],
        },
      });
    }
    if (url.includes('/rest/api/3/issue/CORE-2')) {
      return makeJsonResponse(200, {
        fields: {
          issuelinks: [
            { outwardIssue: { key: 'SUP-10' } },
            { outwardIssue: { key: 'SUP-12' } },
          ],
        },
      });
    }
    if (url.includes('/rest/servicedeskapi/request/SUP-10')) {
      return makeJsonResponse(200, {
        issueKey: 'SUP-10',
        organization: 'Acme Corp',
        reporter: { displayName: 'Alice' },
      });
    }
    if (url.includes('/rest/servicedeskapi/request/SUP-11')) {
      return makeJsonResponse(200, {
        issueKey: 'SUP-11',
        organization: 'Acme Corp',
        reporter: { displayName: 'Bob' },
      });
    }
    if (url.includes('/rest/servicedeskapi/request/SUP-12')) {
      return makeJsonResponse(200, {
        issueKey: 'SUP-12',
        reporter: { displayName: 'Charlie' },
      });
    }
    return makeJsonResponse(404, 'Not found');
  };

  const scan1 = await scanAffectedCustomers({
    launchId: 'CORE:200',
    requestJira: mockRequestJira,
    kvsImpl,
  });

  assert.equal(scan1.status, 'ok');
  assert.equal(scan1.launchId, 'CORE:200');
  assert.equal(scan1.requests.length, 3);
  assert.equal(scan1.groups.length, 2);
  assert.equal(scan1.groups[0].organization, 'Acme Corp');
  assert.equal(scan1.groups[0].count, 2);
  assert.equal(scan1.groups[1].organization, 'Unassigned');
  assert.equal(scan1.groups[1].count, 1);

  const sup10 = scan1.requests.find((r) => r.requestKey === 'SUP-10');
  assert.deepEqual(sup10.sourceIssueKeys, ['CORE-1', 'CORE-2']);
  assert.equal(sup10.replyStatus, 'draft');
  assert.match(sup10.replyDraft, /v2\.0 GA/);
  assert.match(sup10.replyDraft, /\[CORE-1\], \[CORE-2\]/);

  // Customize and approve SUP-10 reply draft
  await upsertAffectedRequest(
    {
      launchId: 'CORE:200',
      requestKey: 'SUP-10',
      replyDraft: 'Custom approved message for Acme.',
      replyStatus: 'approved',
    },
    kvsImpl
  );

  // Re-scan: approved replyDraft must be preserved; draft ones regenerated
  await upsertLaunch(
    { launchId: 'CORE:200', name: 'v2.0 GA Revised' },
    kvsImpl
  );

  const scan2 = await scanAffectedCustomers({
    launchId: 'CORE:200',
    requestJira: mockRequestJira,
    kvsImpl,
  });

  const sup10After = scan2.requests.find((r) => r.requestKey === 'SUP-10');
  assert.equal(sup10After.replyStatus, 'approved');
  assert.equal(sup10After.replyDraft, 'Custom approved message for Acme.');

  const sup11After = scan2.requests.find((r) => r.requestKey === 'SUP-11');
  assert.equal(sup11After.replyStatus, 'draft');
  assert.match(sup11After.replyDraft, /v2\.0 GA Revised/);

  // Toggle approval via approveCustomerReply
  const unapproved = await approveCustomerReply(
    { launchId: 'CORE:200', requestKey: 'SUP-10', approved: false },
    kvsImpl
  );
  assert.equal(unapproved.replyStatus, 'draft');

  const reapproved = await approveCustomerReply(
    { launchId: 'CORE:200', requestKey: 'SUP-10', approved: true },
    kvsImpl
  );
  assert.equal(reapproved.replyStatus, 'approved');

  await assert.rejects(
    () =>
      approveCustomerReply(
        { launchId: 'CORE:200', requestKey: 'SUP-999', approved: true },
        kvsImpl
      ),
    /AffectedRequest not found/
  );
});

test('scanAffectedCustomers degrades gracefully when JSM is absent (R0.7)', async () => {
  const kvsImpl = createMockKvs();
  await upsertLaunch(
    { launchId: 'CORE:300', name: 'v3.0', status: 'upcoming' },
    kvsImpl
  );
  await upsertImpactItem(
    { launchId: 'CORE:300', issueKey: 'CORE-9', customerFacing: true },
    kvsImpl
  );

  const jsmAbsentJira = async (routePath) => {
    const url = routePath?.value ?? String(routePath);
    if (url.includes('/rest/api/3/issue/CORE-9')) {
      return makeJsonResponse(200, {
        fields: {
          issuelinks: [{ outwardIssue: { key: 'SUP-99' } }],
        },
      });
    }
    return makeJsonResponse(404, '');
  };

  const result = await scanAffectedCustomers({
    launchId: 'CORE:300',
    requestJira: jsmAbsentJira,
    kvsImpl,
  });

  assert.equal(result.status, 'unavailable');
  assert.equal(result.launchId, 'CORE:300');
  assert.deepEqual(result.groups, []);
  assert.deepEqual(result.requests, []);
  assert.match(result.message, /404|unavailable/i);
});

test('resolverHandler validates inputs for scanAffectedCustomers, listAffectedCustomers, and approveCustomerReply', async () => {
  await assert.rejects(
    () =>
      resolverHandler({
        call: { functionKey: 'scanAffectedCustomers', payload: {} },
        context: {},
      }),
    /launchId must be a non-empty string/
  );
  await assert.rejects(
    () =>
      resolverHandler({
        call: { functionKey: 'listAffectedCustomers', payload: {} },
        context: {},
      }),
    /launchId must be a non-empty string/
  );
  await assert.rejects(
    () =>
      resolverHandler({
        call: {
          functionKey: 'approveCustomerReply',
          payload: { launchId: 'CORE:1', requestKey: '' },
        },
        context: {},
      }),
    /requestKey must be a non-empty string/
  );
  await assert.rejects(
    () =>
      resolverHandler({
        call: {
          functionKey: 'approveCustomerReply',
          payload: { launchId: 'CORE:1', requestKey: 'SUP-1', approved: 'yes' },
        },
        context: {},
      }),
    /approved must be a boolean/
  );
});
