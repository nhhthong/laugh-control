import {
  ASSET_TYPES,
  getLaunch,
  listAssets,
  listImpactItems,
  upsertAsset,
} from '../storage/entities.js';
import { requireNonEmptyString } from '../storage/validation.js';

const BASE_ASSET_TYPES = ['faq', 'kb', 'talk-track', 'email', 'brief'];
const LEGAL_LABELS = new Set(['privacy', 'pricing']);

function getIssueSummary(issueKey, issueDetails) {
  const detail = issueDetails?.[issueKey];
  const summary = typeof detail?.summary === 'string' ? detail.summary.trim() : '';
  return summary || 'Details pending in Jira';
}

function getIssueLabels(issueKey, issueDetails) {
  const labels = issueDetails?.[issueKey]?.labels;
  if (!Array.isArray(labels)) {
    return [];
  }
  return labels
    .filter((label) => typeof label === 'string')
    .map((label) => label.trim().toLowerCase())
    .filter(Boolean);
}

function requiresLegalNote(impactItems, issueDetails) {
  return impactItems.some((item) => {
    const hasLegalDept =
      Array.isArray(item.departments) && item.departments.includes('legal');
    const labels = getIssueLabels(item.issueKey, issueDetails);
    const hasLegalLabel = labels.some((label) => LEGAL_LABELS.has(label));
    return hasLegalDept || hasLegalLabel;
  });
}

function formatIssueBullets(issueKeys, issueDetails) {
  if (issueKeys.length === 0) {
    return '- _No impacted issues recorded yet._';
  }
  return issueKeys
    .map((key) => `- [${key}] ${getIssueSummary(key, issueDetails)}`)
    .join('\n');
}

function formatLaunchHeader(launch) {
  const title = launch.name || launch.launchId;
  const releasePart = launch.releaseDate ? ` (Target release: ${launch.releaseDate})` : '';
  return `${title}${releasePart}`;
}

function renderAssetTemplate(type, { launch, issueKeys, issueDetails }) {
  const header = formatLaunchHeader(launch);
  const issueBullets = formatIssueBullets(issueKeys, issueDetails);
  const citations = issueKeys.length > 0 ? issueKeys.map((k) => `[${k}]`).join(', ') : 'None';

  switch (type) {
    case 'faq':
      return [
        `# Support FAQ: ${header}`,
        '',
        '## What is changing?',
        issueBullets,
        '',
        '## Customer Questions & Answers',
        ...issueKeys.map(
          (key) =>
            `### Q: How does [${key}] affect customers?\nA: ${getIssueSummary(key, issueDetails)} (Ref: [${key}]).`
        ),
        ...(issueKeys.length === 0
          ? ['### Q: What is included in this release?\nA: Release details are pending.']
          : []),
        '',
        `Sources: ${citations}`,
      ].join('\n');

    case 'kb':
      return [
        `# Support Knowledge Base: ${header}`,
        '',
        '## Overview',
        `This article documents customer-facing changes for ${header}.`,
        '',
        '## Key Changes',
        issueBullets,
        '',
        '## Troubleshooting & Escalation',
        '- Verify the customer is on the updated release version.',
        `- Reference tracked engineering issues (${citations}) when escalating to engineering.`,
      ].join('\n');

    case 'talk-track':
      return [
        `# Sales Talk Track: ${header}`,
        '',
        '## Elevator Pitch',
        `We are shipping ${header} with updates across ${issueKeys.length} tracked item(s): ${citations}.`,
        '',
        '## Value Highlights',
        issueBullets,
        '',
        '## Discovery Questions',
        '- Which of these upcoming capabilities maps to your current workflow bottlenecks?',
        `- Would you like early access or follow-up on ${citations}?`,
      ].join('\n');

    case 'email':
      return [
        `# Customer Email Announcement: ${header}`,
        '',
        `Subject: What's new in ${launch.name || launch.launchId}`,
        '',
        'Hello,',
        '',
        `We are excited to share upcoming updates in ${header}:`,
        '',
        issueBullets,
        '',
        `Tracked references: ${citations}`,
        '',
        'Thank you for building with us.',
      ].join('\n');

    case 'brief':
      return [
        `# Internal Marketing Brief: ${header}`,
        '',
        '## Launch Summary',
        `- Launch ID: ${launch.launchId}`,
        `- Release Date: ${launch.releaseDate ?? 'TBD'}`,
        `- Source Issues: ${citations}`,
        '',
        '## Core Messaging Pillars',
        issueBullets,
        '',
        '## Channel Checklist',
        '- Release blog / changelog draft',
        '- Customer email & in-app announcement',
      ].join('\n');

    case 'legal-note':
      return [
        `# Legal Review Note: ${header}`,
        '',
        '## Review Trigger',
        'This launch includes privacy, pricing, or legal-impacting changes requiring sign-off.',
        '',
        '## Flagged Changes',
        issueBullets,
        '',
        '## Required Sign-Off',
        `- Confirm terms, privacy notices, and pricing disclosures for ${citations}.`,
      ].join('\n');

    default:
      throw new Error(`Unsupported asset type: ${type}`);
  }
}

/**
 * Generate deterministic role-based Markdown launch assets for a Launch.
 * Preserves existing approved assets unless force = true.
 *
 * @param {object} options
 * @param {string} options.launchId
 * @param {Record<string, { summary?: string, labels?: string[] }>} [options.issueDetails]
 * @param {{ get: (key: string) => Promise<any>, set: (key: string, value: any) => Promise<void> }} [options.kvsImpl]
 * @param {boolean} [options.force]
 * @returns {Promise<{ launchId: string, assets: object[] }>}
 */
export async function generateLaunchAssets({
  launchId,
  issueDetails = {},
  kvsImpl,
  force = false,
} = {}) {
  const normalizedLaunchId = requireNonEmptyString(launchId, 'launchId');
  const launch = await getLaunch(normalizedLaunchId, kvsImpl);
  if (!launch) {
    throw new Error(`Launch not found: ${normalizedLaunchId}`);
  }

  const impactItems = await listImpactItems(normalizedLaunchId, kvsImpl);
  const customerFacingItems = impactItems.filter(
    (item) => item.customerFacing === true
  );
  const selectedItems =
    customerFacingItems.length > 0 ? customerFacingItems : impactItems;

  const targetTypes = [...BASE_ASSET_TYPES];
  if (requiresLegalNote(impactItems, issueDetails)) {
    targetTypes.push('legal-note');
  }

  const existingAssets = await listAssets(normalizedLaunchId, kvsImpl);
  const existingByType = new Map(existingAssets.map((asset) => [asset.type, asset]));

  const baseSourceIssueKeys = selectedItems.map((item) => item.issueKey);
  const legalSourceIssueKeys = impactItems
    .filter((item) => {
      const hasLegalDept =
        Array.isArray(item.departments) && item.departments.includes('legal');
      const hasLegalLabel = getIssueLabels(item.issueKey, issueDetails).some((l) =>
        LEGAL_LABELS.has(l)
      );
      return hasLegalDept || hasLegalLabel;
    })
    .map((item) => item.issueKey);

  for (const type of targetTypes) {
    const existing = existingByType.get(type);
    if (existing?.status === 'approved' && !force) {
      continue;
    }

    const issueKeys =
      type === 'legal-note' && legalSourceIssueKeys.length > 0
        ? legalSourceIssueKeys
        : baseSourceIssueKeys;

    const content = renderAssetTemplate(type, {
      launch,
      issueKeys,
      issueDetails,
    });

    await upsertAsset(
      {
        launchId: normalizedLaunchId,
        type,
        content,
        sourceIssueKeys: issueKeys,
        status: 'draft',
      },
      kvsImpl
    );
  }

  const assets = await listAssets(normalizedLaunchId, kvsImpl);
  return { launchId: normalizedLaunchId, assets };
}

/**
 * Update the Markdown content of a launch Asset.
 *
 * @param {object} input
 * @param {string} input.launchId
 * @param {string} input.type
 * @param {string} input.content
 * @param {string} [input.status]
 * @param {{ get: (key: string) => Promise<any>, set: (key: string, value: any) => Promise<void> }} [kvsImpl]
 * @returns {Promise<object>}
 */
export async function updateAssetContent(
  { launchId, type, content, status } = {},
  kvsImpl
) {
  const normalizedLaunchId = requireNonEmptyString(launchId, 'launchId');
  const normalizedType = requireNonEmptyString(type, 'type');
  if (!ASSET_TYPES.includes(normalizedType)) {
    throw new Error(`type must be one of: ${ASSET_TYPES.join(', ')}`);
  }
  if (typeof content !== 'string' || content.trim().length === 0) {
    throw new Error('content must be a non-empty string');
  }

  return upsertAsset(
    {
      launchId: normalizedLaunchId,
      type: normalizedType,
      content,
      status: status ?? 'draft',
    },
    kvsImpl
  );
}

/**
 * Approve or unapprove a launch Asset.
 *
 * @param {object} input
 * @param {string} input.launchId
 * @param {string} input.type
 * @param {boolean} [input.approved]
 * @param {{ get: (key: string) => Promise<any>, set: (key: string, value: any) => Promise<void> }} [kvsImpl]
 * @returns {Promise<object>}
 */
export async function approveAsset(
  { launchId, type, approved = true } = {},
  kvsImpl
) {
  const normalizedLaunchId = requireNonEmptyString(launchId, 'launchId');
  const normalizedType = requireNonEmptyString(type, 'type');
  if (!ASSET_TYPES.includes(normalizedType)) {
    throw new Error(`type must be one of: ${ASSET_TYPES.join(', ')}`);
  }
  if (typeof approved !== 'boolean') {
    throw new Error('approved must be a boolean');
  }

  return upsertAsset(
    {
      launchId: normalizedLaunchId,
      type: normalizedType,
      status: approved ? 'approved' : 'draft',
    },
    kvsImpl
  );
}
