import { kvs } from '@forge/kvs';
import {
  listImpactItems,
  listLaunches,
  listReadinessItems,
} from '../storage/entities.js';
import { requireNonEmptyString } from '../storage/validation.js';

function getSourceIssuesForDepartment(impactItems, department) {
  const sourceKeys = [];
  for (const impact of impactItems) {
    if (
      impact?.customerFacing !== true ||
      typeof impact.issueKey !== 'string' ||
      !Array.isArray(impact.departments)
    ) {
      continue;
    }
    if (
      impact.departments.includes(department) &&
      !sourceKeys.includes(impact.issueKey)
    ) {
      sourceKeys.push(impact.issueKey);
    }
  }
  return sourceKeys;
}

/**
 * Resolve Launch Control context for a Jira issue key: either as a GTM readiness
 * task (ReadinessItem.gtmIssueKey) or as an engineering source issue (ImpactItem.issueKey).
 *
 * @param {string} issueKey
 * @param {{ get: (key: string) => Promise<any> }} [kvsImpl]
 * @returns {Promise<{
 *   issueKey: string,
 *   role: 'gtm-task' | 'engineering-issue' | 'none',
 *   gtmTasks: object[],
 *   engineeringImpacts: object[],
 * }>}
 */
export async function getIssueLaunchContext(issueKey, kvsImpl = kvs) {
  const normalizedIssueKey = requireNonEmptyString(issueKey, 'issueKey');
  const launches = await listLaunches(kvsImpl);

  const perLaunchResults = await Promise.all(
    launches.map(async (launch) => {
      const [readinessItems, impactItems] = await Promise.all([
        listReadinessItems(launch.launchId, kvsImpl),
        listImpactItems(launch.launchId, kvsImpl),
      ]);
      return { launch, readinessItems, impactItems };
    })
  );

  const gtmTasks = [];
  const engineeringImpacts = [];

  for (const { launch, readinessItems, impactItems } of perLaunchResults) {
    const launchName = launch.name ?? launch.versionId ?? launch.launchId;
    const releaseDate = launch.releaseDate ?? null;

    for (const item of readinessItems) {
      if (item.gtmIssueKey === normalizedIssueKey) {
        gtmTasks.push({
          launchId: launch.launchId,
          launchName,
          releaseDate,
          department: item.department,
          taskType: item.taskType,
          status: item.status,
          sourceIssueKeys: getSourceIssuesForDepartment(
            impactItems,
            item.department
          ),
        });
      }
    }

    for (const item of impactItems) {
      if (item.issueKey === normalizedIssueKey) {
        engineeringImpacts.push({
          launchId: launch.launchId,
          launchName,
          releaseDate,
          customerFacing: Boolean(item.customerFacing),
          departments: Array.isArray(item.departments)
            ? [...item.departments]
            : [],
          source: item.source ?? 'rule',
        });
      }
    }
  }

  const role =
    gtmTasks.length > 0
      ? 'gtm-task'
      : engineeringImpacts.length > 0
        ? 'engineering-issue'
        : 'none';

  return {
    issueKey: normalizedIssueKey,
    role,
    gtmTasks,
    engineeringImpacts,
  };
}
