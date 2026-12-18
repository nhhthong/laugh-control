import { asApp, route } from '@forge/api';
import {
  getLaunch,
  listImpactItems,
  upsertImpactItem,
} from '../storage/entities.js';
import { getSettings } from '../storage/settings.js';
import { readResponseBody } from '../spike/http-helpers.js';

const LABEL_RULES = {
  'customer-facing': {
    customerFacing: true,
    departments: ['support', 'sales', 'marketing', 'docs'],
  },
  pricing: {
    customerFacing: true,
    departments: ['sales', 'marketing', 'legal'],
  },
  'breaking-change': {
    customerFacing: true,
    departments: ['support', 'docs', 'sales'],
  },
  privacy: {
    customerFacing: true,
    departments: ['legal', 'docs', 'support'],
  },
};

const CUSTOMER_FACING_ISSUE_TYPES = new Set([
  'story',
  'feature',
  'new feature',
  'improvement',
]);

const KEYWORD_RULES = [
  {
    pattern: /\bbilling\b/i,
    customerFacing: true,
    departments: ['sales', 'support', 'legal'],
  },
  {
    pattern: /\bpricing\b/i,
    customerFacing: true,
    departments: ['sales', 'marketing', 'legal'],
  },
  {
    pattern: /\bapi\b/i,
    customerFacing: false,
    departments: ['docs', 'support'],
  },
  {
    pattern: /\bbreaking\b/i,
    customerFacing: true,
    departments: ['support', 'docs', 'sales'],
  },
  {
    pattern: /\bprivacy\b/i,
    customerFacing: true,
    departments: ['legal', 'docs', 'support'],
  },
  {
    pattern: /\bgdpr\b/i,
    customerFacing: true,
    departments: ['legal', 'docs', 'support'],
  },
  {
    pattern: /\bsecurity\b/i,
    customerFacing: true,
    departments: ['legal', 'support'],
  },
  {
    pattern: /\bui\b/i,
    customerFacing: true,
    departments: ['support', 'docs', 'marketing'],
  },
  {
    pattern: /\bonboarding\b/i,
    customerFacing: true,
    departments: ['support', 'sales', 'docs'],
  },
  {
    pattern: /\bmigration\b/i,
    customerFacing: true,
    departments: ['support', 'docs'],
  },
  {
    pattern: /\brelease\b/i,
    customerFacing: true,
    departments: ['marketing', 'docs', 'support'],
  },
];

/**
 * Extract plain text from a string or Jira Atlassian Document Format (ADF) node.
 *
 * @param {any} value
 * @returns {string}
 */
function extractText(value) {
  if (typeof value === 'string') {
    return value;
  }
  if (!value || typeof value !== 'object') {
    return '';
  }
  if (Array.isArray(value)) {
    return value.map(extractText).filter(Boolean).join(' ');
  }
  const parts = [];
  if (typeof value.text === 'string') {
    parts.push(value.text);
  }
  if (Array.isArray(value.content)) {
    parts.push(extractText(value.content));
  }
  return parts.filter(Boolean).join(' ');
}

function addDepartments(targetSet, departments) {
  for (const dept of departments) {
    targetSet.add(dept);
  }
}

/**
 * Deterministically classify a Jira issue into customerFacing and affected departments.
 *
 * @param {Record<string, any>} issue
 * @param {string[]} [allowedDepartments]
 * @returns {{ customerFacing: boolean, departments: string[], source: 'rule' }}
 */
export function classifyIssueImpact(issue, allowedDepartments) {
  const fields = issue?.fields ?? issue ?? {};
  const labels = Array.isArray(fields.labels)
    ? fields.labels
        .filter((label) => typeof label === 'string')
        .map((label) => label.trim().toLowerCase())
    : [];
  const issueType = String(fields.issuetype?.name ?? '')
    .trim()
    .toLowerCase();
  const componentNames = Array.isArray(fields.components)
    ? fields.components
        .map((comp) => (typeof comp === 'string' ? comp : comp?.name ?? ''))
        .filter(Boolean)
    : [];

  const textCorpus = [
    extractText(fields.summary),
    extractText(fields.description),
    componentNames.join(' '),
  ]
    .filter(Boolean)
    .join(' ');

  let customerFacing = false;
  const departments = new Set();

  for (const label of labels) {
    const rule = LABEL_RULES[label];
    if (rule) {
      if (rule.customerFacing) {
        customerFacing = true;
      }
      addDepartments(departments, rule.departments);
    }
  }

  if (CUSTOMER_FACING_ISSUE_TYPES.has(issueType)) {
    customerFacing = true;
    addDepartments(departments, ['support', 'marketing', 'docs']);
  }

  let matchedKeyword = false;
  for (const rule of KEYWORD_RULES) {
    if (rule.pattern.test(textCorpus)) {
      matchedKeyword = true;
      if (rule.customerFacing) {
        customerFacing = true;
      }
      addDepartments(departments, rule.departments);
    }
  }

  if (
    issueType === 'bug' &&
    (labels.includes('customer-facing') || matchedKeyword)
  ) {
    departments.add('support');
  }

  let filteredDepartments = [...departments];
  if (Array.isArray(allowedDepartments)) {
    const allowedSet = new Set(allowedDepartments);
    filteredDepartments = filteredDepartments.filter((dept) =>
      allowedSet.has(dept)
    );
  }

  return {
    customerFacing,
    departments: filteredDepartments,
    source: 'rule',
  };
}

/**
 * Scan Jira issues for a Launch's fixVersion, classify impact deterministically,
 * and persist ImpactItems while preserving existing manual overrides.
 *
 * @param {object} options
 * @param {string} options.launchId
 * @param {(path: any, init?: any) => Promise<any>} [options.requestJira]
 * @param {{ get: (key: string) => Promise<any>, set: (key: string, value: any) => Promise<void> }} [options.kvsImpl]
 * @returns {Promise<{ launchId: string, items: object[] }>}
 */
export async function scanLaunchImpact({
  launchId,
  requestJira,
  kvsImpl,
} = {}) {
  const launch = await getLaunch(launchId, kvsImpl);
  if (!launch) {
    throw new Error(`Launch not found: ${launchId}`);
  }
  if (!launch.projectKey || !launch.versionId) {
    throw new Error(`Launch ${launchId} is missing projectKey or versionId`);
  }

  const settings = await getSettings(kvsImpl);
  const client = requestJira ?? ((path, init) => asApp().requestJira(path, init));
  const safeProject = String(launch.projectKey).replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  const safeVersion = String(launch.versionId).replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  const jql = `project = "${safeProject}" AND fixVersion = "${safeVersion}"`;

  const issues = [];
  let nextPageToken = null;
  for (let page = 0; page < 20; page += 1) {
    const searchRoute = nextPageToken
      ? route`/rest/api/3/search/jql?jql=${jql}&fields=summary,issuetype,labels,components,description&nextPageToken=${nextPageToken}`
      : route`/rest/api/3/search/jql?jql=${jql}&fields=summary,issuetype,labels,components,description`;

    const response = await client(searchRoute, {
      headers: { Accept: 'application/json' },
    });

    if (!response?.ok) {
      const body = await readResponseBody(response);
      throw new Error(
        `Jira search failed (${response?.status ?? 0}): ${body || 'Unknown error'}`
      );
    }

    const data = await response.json();
    if (Array.isArray(data?.issues)) {
      issues.push(...data.issues);
    }
    if (!data?.nextPageToken || data?.isLast === true) {
      break;
    }
    nextPageToken = data.nextPageToken;
  }

  const existingItems = await listImpactItems(launchId, kvsImpl);
  const manualByIssueKey = new Map(
    existingItems
      .filter((item) => item.source === 'manual')
      .map((item) => [item.issueKey, item])
  );

  for (const issue of issues) {
    const issueKey = issue?.key;
    if (!issueKey || manualByIssueKey.has(issueKey)) {
      continue;
    }

    const classified = classifyIssueImpact(issue, settings.departments);
    await upsertImpactItem(
      {
        launchId,
        issueKey,
        customerFacing: classified.customerFacing,
        departments: classified.departments,
        source: 'rule',
      },
      kvsImpl
    );
  }

  const items = await listImpactItems(launchId, kvsImpl);
  return { launchId, items };
}

/**
 * Persist a manual override for a Launch's ImpactItem.
 *
 * @param {object} options
 * @param {string} options.launchId
 * @param {string} options.issueKey
 * @param {boolean} [options.customerFacing]
 * @param {string[]} [options.departments]
 * @param {{ get: (key: string) => Promise<any>, set: (key: string, value: any) => Promise<void> }} [kvsImpl]
 * @returns {Promise<object>}
 */
export async function setImpactOverride(
  { launchId, issueKey, customerFacing, departments } = {},
  kvsImpl
) {
  return upsertImpactItem(
    {
      launchId,
      issueKey,
      customerFacing,
      departments,
      source: 'manual',
    },
    kvsImpl
  );
}
