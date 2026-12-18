import test from 'node:test';
import assert from 'node:assert/strict';

import {
  approveAsset,
  generateLaunchAssets,
  updateAssetContent,
} from '../src/assets/generator.js';
import {
  listAssets,
  upsertImpactItem,
  upsertLaunch,
} from '../src/storage/entities.js';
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

test('generateLaunchAssets creates 5 base role-based Markdown drafts citing sourceIssueKeys', async () => {
  const kvsImpl = createMockKvs();
  await upsertLaunch(
    {
      launchId: 'CORE:101',
      versionId: '101',
      projectKey: 'CORE',
      name: 'v2.0 GA',
      releaseDate: '2026-06-01',
      status: 'upcoming',
    },
    kvsImpl
  );

  await upsertImpactItem(
    {
      launchId: 'CORE:101',
      issueKey: 'CORE-1',
      customerFacing: true,
      departments: ['support', 'marketing'],
      source: 'rule',
    },
    kvsImpl
  );
  await upsertImpactItem(
    {
      launchId: 'CORE:101',
      issueKey: 'CORE-2',
      customerFacing: false,
      departments: ['docs'],
      source: 'rule',
    },
    kvsImpl
  );

  const result = await generateLaunchAssets({
    launchId: 'CORE:101',
    issueDetails: {
      'CORE-1': { summary: 'Self-serve SSO onboarding flow', labels: ['customer-facing'] },
      'CORE-2': { summary: 'Internal refactor', labels: [] },
    },
    kvsImpl,
  });

  assert.equal(result.launchId, 'CORE:101');
  const types = result.assets.map((a) => a.type).sort();
  assert.deepEqual(types, ['brief', 'email', 'faq', 'kb', 'talk-track']);

  for (const asset of result.assets) {
    assert.equal(asset.status, 'draft');
    assert.deepEqual(asset.sourceIssueKeys, ['CORE-1']);
    assert.match(asset.content, /\[CORE-1\]/);
    assert.match(asset.content, /Self-serve SSO onboarding flow/);
    assert.doesNotMatch(asset.content, /CORE-2/);
  }
});

test('generateLaunchAssets falls back to all ImpactItems when none are customerFacing', async () => {
  const kvsImpl = createMockKvs();
  await upsertLaunch(
    {
      launchId: 'CORE:102',
      versionId: '102',
      projectKey: 'CORE',
      name: 'v2.1',
      status: 'upcoming',
    },
    kvsImpl
  );
  await upsertImpactItem(
    {
      launchId: 'CORE:102',
      issueKey: 'CORE-9',
      customerFacing: false,
      departments: ['support'],
      source: 'rule',
    },
    kvsImpl
  );

  const result = await generateLaunchAssets({
    launchId: 'CORE:102',
    issueDetails: {
      'CORE-9': { summary: 'API rate limit header update' },
    },
    kvsImpl,
  });

  assert.equal(result.assets.length, 5);
  assert.deepEqual(result.assets[0].sourceIssueKeys, ['CORE-9']);
  assert.match(result.assets[0].content, /\[CORE-9\]/);
});

test('generateLaunchAssets adds conditional legal-note for legal department or privacy/pricing labels', async () => {
  const kvsImpl = createMockKvs();
  await upsertLaunch(
    {
      launchId: 'CORE:201',
      versionId: '201',
      projectKey: 'CORE',
      name: 'v3.0 Billing',
      status: 'upcoming',
    },
    kvsImpl
  );
  await upsertImpactItem(
    {
      launchId: 'CORE:201',
      issueKey: 'CORE-10',
      customerFacing: true,
      departments: ['sales', 'legal'],
      source: 'rule',
    },
    kvsImpl
  );

  const deptResult = await generateLaunchAssets({
    launchId: 'CORE:201',
    issueDetails: {
      'CORE-10': { summary: 'New usage-based billing tiers' },
    },
    kvsImpl,
  });
  assert.equal(deptResult.assets.length, 6);
  const legalAsset = deptResult.assets.find((a) => a.type === 'legal-note');
  assert.ok(legalAsset, 'legal-note should be generated for legal department');
  assert.match(legalAsset.content, /Legal Review Note/);
  assert.match(legalAsset.content, /\[CORE-10\]/);

  // Also verify trigger via privacy/pricing label even if departments doesn't list legal
  const kvsLabel = createMockKvs();
  await upsertLaunch(
    {
      launchId: 'CORE:202',
      versionId: '202',
      projectKey: 'CORE',
      name: 'v3.1 Privacy',
      status: 'upcoming',
    },
    kvsLabel
  );
  await upsertImpactItem(
    {
      launchId: 'CORE:202',
      issueKey: 'CORE-11',
      customerFacing: true,
      departments: ['support'],
      source: 'manual',
    },
    kvsLabel
  );

  const labelResult = await generateLaunchAssets({
    launchId: 'CORE:202',
    issueDetails: {
      'CORE-11': { summary: 'Cookie consent banner', labels: ['Privacy'] },
    },
    kvsImpl: kvsLabel,
  });
  assert.ok(
    labelResult.assets.some((a) => a.type === 'legal-note'),
    'legal-note should be generated when privacy/pricing label is present'
  );
});

test('generateLaunchAssets preserves approved assets on re-generation unless force is true', async () => {
  const kvsImpl = createMockKvs();
  await upsertLaunch(
    {
      launchId: 'CORE:301',
      versionId: '301',
      projectKey: 'CORE',
      name: 'v4.0',
      status: 'upcoming',
    },
    kvsImpl
  );
  await upsertImpactItem(
    {
      launchId: 'CORE:301',
      issueKey: 'CORE-20',
      customerFacing: true,
      departments: ['support'],
      source: 'rule',
    },
    kvsImpl
  );

  await generateLaunchAssets({
    launchId: 'CORE:301',
    issueDetails: { 'CORE-20': { summary: 'Initial summary' } },
    kvsImpl,
  });

  await updateAssetContent(
    {
      launchId: 'CORE:301',
      type: 'faq',
      content: '# Custom Approved FAQ\n\nHand-edited by PM.',
    },
    kvsImpl
  );
  await approveAsset({ launchId: 'CORE:301', type: 'faq', approved: true }, kvsImpl);

  // Re-generate with updated summary and force = false
  await generateLaunchAssets({
    launchId: 'CORE:301',
    issueDetails: { 'CORE-20': { summary: 'Updated summary' } },
    kvsImpl,
  });

  const afterRegen = await listAssets('CORE:301', kvsImpl);
  const faq = afterRegen.find((a) => a.type === 'faq');
  const kb = afterRegen.find((a) => a.type === 'kb');

  assert.equal(faq.status, 'approved');
  assert.equal(faq.content, '# Custom Approved FAQ\n\nHand-edited by PM.');
  assert.equal(kb.status, 'draft');
  assert.match(kb.content, /Updated summary/);

  // Re-generate with force = true overwrites approved asset
  await generateLaunchAssets({
    launchId: 'CORE:301',
    issueDetails: { 'CORE-20': { summary: 'Forced summary' } },
    kvsImpl,
    force: true,
  });
  const afterForce = await listAssets('CORE:301', kvsImpl);
  const forcedFaq = afterForce.find((a) => a.type === 'faq');
  assert.equal(forcedFaq.status, 'draft');
  assert.match(forcedFaq.content, /Forced summary/);
});

test('generateLaunchAssets throws if Launch is not found', async () => {
  const kvsImpl = createMockKvs();
  await assert.rejects(
    () => generateLaunchAssets({ launchId: 'CORE:missing', kvsImpl }),
    /Launch not found: CORE:missing/
  );
});

test('updateAssetContent and approveAsset validate inputs and manage draft/approved workflow', async () => {
  const kvsImpl = createMockKvs();

  const updated = await updateAssetContent(
    {
      launchId: 'CORE:401',
      type: 'email',
      content: '# Launch Email\n\nReady for review.',
    },
    kvsImpl
  );
  assert.equal(updated.status, 'draft');
  assert.equal(updated.content, '# Launch Email\n\nReady for review.');

  const approved = await approveAsset(
    { launchId: 'CORE:401', type: 'email', approved: true },
    kvsImpl
  );
  assert.equal(approved.status, 'approved');
  assert.equal(approved.content, '# Launch Email\n\nReady for review.');

  const unapproved = await approveAsset(
    { launchId: 'CORE:401', type: 'email', approved: false },
    kvsImpl
  );
  assert.equal(unapproved.status, 'draft');

  await assert.rejects(
    () => updateAssetContent({ launchId: '', type: 'email', content: 'hi' }, kvsImpl),
    /launchId must be a non-empty string/
  );
  await assert.rejects(
    () => updateAssetContent({ launchId: 'CORE:401', type: 'email', content: '   ' }, kvsImpl),
    /content must be a non-empty string/
  );
  await assert.rejects(
    () => approveAsset({ launchId: 'CORE:401', type: '' }, kvsImpl),
    /type must be a non-empty string/
  );
});

test('resolverHandler validates inputs for generateLaunchAssets, listLaunchAssets, updateAsset, and approveAsset', async () => {
  await assert.rejects(
    () => resolverHandler({ call: { functionKey: 'generateLaunchAssets', payload: {} }, context: {} }),
    /launchId must be a non-empty string/
  );
  await assert.rejects(
    () => resolverHandler({ call: { functionKey: 'listLaunchAssets', payload: {} }, context: {} }),
    /launchId must be a non-empty string/
  );
  await assert.rejects(
    () =>
      resolverHandler({
        call: { functionKey: 'updateAsset', payload: { launchId: 'CORE:1', type: 'faq', content: '' } },
        context: {},
      }),
    /content must be a non-empty string/
  );
  await assert.rejects(
    () =>
      resolverHandler({
        call: { functionKey: 'approveAsset', payload: { launchId: 'CORE:1', type: '' } },
        context: {},
      }),
    /type must be a non-empty string/
  );
});
