import { asApp, route } from '@forge/api';
import { kvs } from '@forge/kvs';
import {
  getLaunch,
  listImpactItems,
  listReadinessItems,
  upsertReadinessItem,
} from '../storage/entities.js';
import { getSettings } from '../storage/settings.js';
import { requireNonEmptyString } from '../storage/validation.js';
import { readResponseBody } from '../spike/http-helpers.js';
import { syncReadinessChecklist } from './score.js';

const JSON_HEADERS = {
  Accept: 'application/json',
  'Content-Type': 'application/json',
};

function getJiraClient(requestJira) {
  return requestJira ?? ((path, init) => asApp().requestJira(path, init));
}

function buildDescriptionAdf(launch, item, sourceIssueKeys) {
  const launchLabel = launch?.name ?? launch?.launchId ?? item.launchId;
  const sourceList =
    sourceIssueKeys.length > 0 ? sourceIssueKeys.join(', ') : 'None';
  const text = [
    `Launch: ${launchLabel} (${item.launchId})`,
    `Department: ${item.department}`,
    `Task: ${item.taskType}`,
    `Source issues: ${sourceList}`,
  ].join('\n');

  return {
    type: 'doc',
    version: 1,
    content: [
      {
        type: 'paragraph',
        content: [{ type: 'text', text }],
      },
    ],
  };
}

function getSourceIssuesByDepartment(impactItems) {
  const map = new Map();
  for (const impact of impactItems) {
    if (
      impact?.customerFacing !== true ||
      typeof impact.issueKey !== 'string' ||
      !Array.isArray(impact.departments)
    ) {
      continue;
    }
    for (const dept of impact.departments) {
      if (typeof dept !== 'string' || dept.trim().length === 0) {
        continue;
      }
      const key = dept.trim();
      const existing = map.get(key);
      if (existing) {
        if (!existing.includes(impact.issueKey)) {
          existing.push(impact.issueKey);
        }
      } else {
        map.set(key, [impact.issueKey]);
      }
    }
  }
  return map;
}

async function linkIssueToSources(client, gtmIssueKey, sourceIssueKeys) {
  const linkedIssues = [];
  for (const sourceIssueKey of sourceIssueKeys) {
    try {
      const response = await client(route`/rest/api/3/issueLink`, {
        method: 'POST',
        headers: JSON_HEADERS,
        body: JSON.stringify({
          type: { name: 'Relates' },
          inwardIssue: { key: gtmIssueKey },
          outwardIssue: { key: sourceIssueKey },
        }),
      });
      if (response?.ok) {
        linkedIssues.push(sourceIssueKey);
      }
    } catch {
      // Ignore link errors gracefully if link type differs or link fails
    }
  }
  return linkedIssues;
}

async function extractErrorDetails(response) {
  const body = await readResponseBody(response);
  return body || `HTTP ${response?.status ?? 0}`;
}

/**
 * Map a Jira status category key (and optional status name) to a ReadinessItem status.
 *
 * @param {string | null | undefined} statusCategoryKey
 * @param {string | null | undefined} [statusName]
 * @returns {'todo' | 'in-progress' | 'done'}
 */
export function mapJiraStatusToReadiness(statusCategoryKey, statusName) {
  if (typeof statusCategoryKey === 'string' && statusCategoryKey.trim().length > 0) {
    const normalized = statusCategoryKey.trim().toLowerCase();
    if (normalized === 'done') {
      return 'done';
    }
    if (normalized === 'indeterminate') {
      return 'in-progress';
    }
    return 'todo';
  }

  if (typeof statusName === 'string' && statusName.trim().length > 0) {
    const normalizedName = statusName.trim().toLowerCase();
    if (normalizedName === 'done') {
      return 'done';
    }
    if (normalizedName === 'in progress') {
      return 'in-progress';
    }
  }

  return 'todo';
}

/**
 * Idempotently create Jira tasks in Settings.gtmProjectKey for ReadinessItems
 * without a gtmIssueKey and link them to customer-facing source issues.
 *
 * @param {object} params
 * @param {string} params.launchId
 * @param {(path: any, init?: any) => Promise<any>} [params.requestJira]
 * @param {{ get: (key: string) => Promise<any>, set: (key: string, value: any) => Promise<void> }} [params.kvsImpl]
 * @returns {Promise<{ launchId: string, created: object[], skipped: object[], errors: object[] }>}
 */
export async function createMissingGtmTasks({
  launchId,
  requestJira,
  kvsImpl = kvs,
} = {}) {
  const normalizedLaunchId = requireNonEmptyString(launchId, 'launchId');
  await syncReadinessChecklist(normalizedLaunchId, kvsImpl);

  const [launch, settings, impactItems, readinessItems] = await Promise.all([
    getLaunch(normalizedLaunchId, kvsImpl),
    getSettings(kvsImpl),
    listImpactItems(normalizedLaunchId, kvsImpl),
    listReadinessItems(normalizedLaunchId, kvsImpl),
  ]);

  if (!launch) {
    throw new Error(`Launch not found: ${normalizedLaunchId}`);
  }

  const client = getJiraClient(requestJira);
  const sourcesByDept = getSourceIssuesByDepartment(impactItems);
  const created = [];
  const skipped = [];
  const errors = [];

  for (const item of readinessItems) {
    if (item.gtmIssueKey) {
      skipped.push({
        department: item.department,
        taskType: item.taskType,
        gtmIssueKey: item.gtmIssueKey,
      });
      continue;
    }

    const sourceIssueKeys = sourcesByDept.get(item.department) ?? [];
    const payload = {
      fields: {
        project: { key: settings.gtmProjectKey },
        summary: `[${launch.name ?? launch.launchId}] ${item.department}: ${item.taskType}`,
        issuetype: { name: 'Task' },
        labels: ['launch-control', item.department.trim().toLowerCase().replace(/\s+/g, '-')],
        description: buildDescriptionAdf(launch, item, sourceIssueKeys),
      },
    };

    try {
      const response = await client(route`/rest/api/3/issue`, {
        method: 'POST',
        headers: JSON_HEADERS,
        body: JSON.stringify(payload),
      });

      if (!response?.ok) {
        errors.push({
          department: item.department,
          taskType: item.taskType,
          status: response?.status ?? 0,
          error: await extractErrorDetails(response),
        });
        continue;
      }

      const data = await response.json();
      if (!data?.key) {
        errors.push({
          department: item.department,
          taskType: item.taskType,
          status: response.status ?? 0,
          error: 'Jira response missing issue key',
        });
        continue;
      }

      await upsertReadinessItem(
        {
          ...item,
          gtmIssueKey: data.key,
        },
        kvsImpl
      );

      const linkedIssues = await linkIssueToSources(
        client,
        data.key,
        sourceIssueKeys
      );

      created.push({
        department: item.department,
        taskType: item.taskType,
        gtmIssueKey: data.key,
        linkedIssues,
      });
    } catch (err) {
      errors.push({
        department: item.department,
        taskType: item.taskType,
        status: err?.status ?? 0,
        error: err?.message ?? String(err),
      });
    }
  }

  return {
    launchId: normalizedLaunchId,
    created,
    skipped,
    errors,
  };
}

/**
 * Sync ReadinessItem statuses from linked Jira GTM task statuses.
 *
 * @param {object} params
 * @param {string} params.launchId
 * @param {(path: any, init?: any) => Promise<any>} [params.requestJira]
 * @param {{ get: (key: string) => Promise<any>, set: (key: string, value: any) => Promise<void> }} [params.kvsImpl]
 * @returns {Promise<{ launchId: string, updated: object[], errors: object[] }>}
 */
export async function syncGtmTaskStatuses({
  launchId,
  requestJira,
  kvsImpl = kvs,
} = {}) {
  const normalizedLaunchId = requireNonEmptyString(launchId, 'launchId');
  const launch = await getLaunch(normalizedLaunchId, kvsImpl);
  if (!launch) {
    throw new Error(`Launch not found: ${normalizedLaunchId}`);
  }

  const readinessItems = await listReadinessItems(normalizedLaunchId, kvsImpl);
  const client = getJiraClient(requestJira);
  const updated = [];
  const errors = [];

  for (const item of readinessItems) {
    if (!item.gtmIssueKey) {
      continue;
    }

    try {
      const response = await client(
        route`/rest/api/3/issue/${item.gtmIssueKey}?fields=status`,
        {
          headers: { Accept: 'application/json' },
        }
      );

      if (!response?.ok) {
        errors.push({
          department: item.department,
          taskType: item.taskType,
          gtmIssueKey: item.gtmIssueKey,
          status: response?.status ?? 0,
          error: await extractErrorDetails(response),
        });
        continue;
      }

      const data = await response.json();
      const statusCategoryKey = data?.fields?.status?.statusCategory?.key;
      const statusName = data?.fields?.status?.name;
      const nextStatus = mapJiraStatusToReadiness(statusCategoryKey, statusName);

      if (nextStatus !== item.status) {
        await upsertReadinessItem(
          {
            ...item,
            status: nextStatus,
          },
          kvsImpl
        );
        updated.push({
          department: item.department,
          taskType: item.taskType,
          gtmIssueKey: item.gtmIssueKey,
          previousStatus: item.status,
          status: nextStatus,
        });
      }
    } catch (err) {
      errors.push({
        department: item.department,
        taskType: item.taskType,
        gtmIssueKey: item.gtmIssueKey,
        status: err?.status ?? 0,
        error: err?.message ?? String(err),
      });
    }
  }

  return {
    launchId: normalizedLaunchId,
    updated,
    errors,
  };
}
