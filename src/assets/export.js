import { getLaunch, listAssets } from '../storage/entities.js';
import { requireNonEmptyString } from '../storage/validation.js';

export const ASSET_ROLE_TITLES = {
  faq: 'Support FAQ',
  kb: 'Support Knowledge Base',
  'talk-track': 'Sales Talk Track',
  email: 'Customer Email Announcement',
  brief: 'Internal Marketing Brief',
  'legal-note': 'Legal Review Note',
};

export function getAssetRoleTitle(type) {
  return ASSET_ROLE_TITLES[type] ?? type;
}

function formatSourceIssues(sourceIssueKeys) {
  if (!Array.isArray(sourceIssueKeys) || sourceIssueKeys.length === 0) {
    return 'None';
  }
  return sourceIssueKeys.map((key) => `[${key}]`).join(', ');
}

function formatAssetSection(asset) {
  const title = getAssetRoleTitle(asset.type);
  const status = asset.status ?? 'draft';
  const sources = formatSourceIssues(asset.sourceIssueKeys);
  const body = typeof asset.content === 'string' && asset.content.trim().length > 0
    ? asset.content.trimEnd()
    : '_No content._';

  return [
    `## ${title} (\`${asset.type}\`)`,
    '',
    `- **Status:** ${status}`,
    `- **Source Issues:** ${sources}`,
    '',
    body,
  ].join('\n');
}

/**
 * Compile all persisted Launch Assets into a single Markdown export bundle.
 *
 * @param {string} launchId
 * @param {{ get: (key: string) => Promise<any> }} [kvsImpl]
 * @returns {Promise<{ launchId: string, markdown: string, assetCount: number }>}
 */
export async function exportLaunchAssetsMarkdown(launchId, kvsImpl) {
  const normalizedLaunchId = requireNonEmptyString(launchId, 'launchId');
  const launch = await getLaunch(normalizedLaunchId, kvsImpl);
  if (!launch) {
    throw new Error(`Launch not found: ${normalizedLaunchId}`);
  }

  const assets = await listAssets(normalizedLaunchId, kvsImpl);
  const launchTitle = launch.name || launch.launchId;

  const headerLines = [
    `# Launch Assets Bundle: ${launchTitle}`,
    '',
    `- **Launch ID:** ${launch.launchId}`,
    `- **Project:** ${launch.projectKey ?? 'N/A'}`,
    `- **Release Date:** ${launch.releaseDate ?? 'TBD'}`,
    `- **Status:** ${launch.status ?? 'upcoming'}`,
    `- **Total Assets:** ${assets.length}`,
  ];

  const sections =
    assets.length === 0
      ? ['_No launch assets generated yet._']
      : assets.map((asset) => formatAssetSection(asset));

  const markdown = `${headerLines.join('\n')}\n\n---\n\n${sections.join('\n\n---\n\n')}\n`;

  return {
    launchId: normalizedLaunchId,
    markdown,
    assetCount: assets.length,
  };
}
