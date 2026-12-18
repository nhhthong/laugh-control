import test from 'node:test';
import assert from 'node:assert/strict';

import { exportLaunchAssetsMarkdown } from '../src/assets/export.js';
import { approveAsset, generateLaunchAssets } from '../src/assets/generator.js';
import { upsertImpactItem, upsertLaunch } from '../src/storage/entities.js';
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

test('exportLaunchAssetsMarkdown formats Launch header when no assets exist', async () => {
  const kvsImpl = createMockKvs();
  await upsertLaunch(
    {
      launchId: 'APP:100',
      versionId: '100',
      projectKey: 'APP',
      name: 'v1.0 Empty',
      releaseDate: '2026-12-31',
      status: 'upcoming',
    },
    kvsImpl
  );

  const result = await exportLaunchAssetsMarkdown('APP:100', kvsImpl);
  assert.equal(result.launchId, 'APP:100');
  assert.equal(result.assetCount, 0);
  assert.match(result.markdown, /# Launch Assets Bundle: v1\.0 Empty/);
  assert.match(result.markdown, /\*\*Project:\*\* APP/);
  assert.match(result.markdown, /\*\*Release Date:\*\* 2026-12-31/);
  assert.match(result.markdown, /\*\*Status:\*\* upcoming/);
  assert.match(result.markdown, /\*\*Total Assets:\*\* 0/);
  assert.match(result.markdown, /No launch assets generated yet/);
});

test('exportLaunchAssetsMarkdown compiles multiple assets with role titles, status, sourceIssueKeys, and content', async () => {
  const kvsImpl = createMockKvs();
  await upsertLaunch(
    {
      launchId: 'CORE:200',
      versionId: '200',
      projectKey: 'CORE',
      name: 'v2.0 Launch',
      releaseDate: '2026-11-15',
      status: 'released',
    },
    kvsImpl
  );
  await upsertImpactItem(
    {
      launchId: 'CORE:200',
      issueKey: 'CORE-12',
      customerFacing: true,
      departments: ['support', 'marketing'],
      source: 'rule',
    },
    kvsImpl
  );

  await generateLaunchAssets({
    launchId: 'CORE:200',
    issueDetails: {
      'CORE-12': { summary: 'Add SAML SSO support' },
    },
    kvsImpl,
  });
  await approveAsset({ launchId: 'CORE:200', type: 'faq', approved: true }, kvsImpl);

  const result = await exportLaunchAssetsMarkdown('CORE:200', kvsImpl);
  assert.equal(result.launchId, 'CORE:200');
  assert.equal(result.assetCount, 5);
  assert.match(result.markdown, /# Launch Assets Bundle: v2\.0 Launch/);
  assert.match(result.markdown, /## Support FAQ \(`faq`\)/);
  assert.match(result.markdown, /## Support Knowledge Base \(`kb`\)/);
  assert.match(result.markdown, /\*\*Status:\*\* approved/);
  assert.match(result.markdown, /\*\*Status:\*\* draft/);
  assert.match(result.markdown, /\*\*Source Issues:\*\* \[CORE-12\]/);
  assert.match(result.markdown, /Add SAML SSO support/);
});

test('exportLaunchAssetsMarkdown rejects when Launch is not found or launchId is invalid', async () => {
  const kvsImpl = createMockKvs();
  await assert.rejects(
    () => exportLaunchAssetsMarkdown('CORE:missing', kvsImpl),
    /Launch not found: CORE:missing/
  );
  await assert.rejects(
    () => exportLaunchAssetsMarkdown('   ', kvsImpl),
    /launchId must be a non-empty string/
  );
});

test('exportLaunchAssets resolver validates launchId in resolverHandler', async () => {
  await assert.rejects(
    () =>
      resolverHandler({
        call: { functionKey: 'exportLaunchAssets', payload: {} },
        context: {},
      }),
    /launchId must be a non-empty string/
  );
  await assert.rejects(
    () =>
      resolverHandler({
        call: { functionKey: 'exportLaunchAssets', payload: { launchId: '' } },
        context: {},
      }),
    /launchId must be a non-empty string/
  );
});
