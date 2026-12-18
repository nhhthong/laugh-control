import { kvs } from '@forge/kvs';
import {
  ASSET_TYPES,
  getLaunch,
  listImpactItems,
  listLaunches,
} from '../storage/entities.js';
import { getLaunchReadiness } from '../readiness/score.js';
import { getReadinessBoard } from '../readiness/board.js';
import { createMissingGtmTasks } from '../readiness/tasks.js';
import { updateAssetContent } from '../assets/generator.js';

function normalizeOptionalString(value) {
  if (typeof value !== 'string') {
    return null;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * Resolve a Launch by `launchId`, or by `versionName` (case-insensitive on `name`,
 * optionally scoped by `projectKey`). Returns `null` if not specified or not found.
 *
 * @param {{ launchId?: string, projectKey?: string, versionName?: string }} [payload]
 * @param {{ get: (key: string) => Promise<any>, set: (key: string, value: any) => Promise<void> }} [kvsImpl]
 * @returns {Promise<object | null>}
 */
export async function resolveLaunch(payload = {}, kvsImpl = kvs) {
  const launchId = normalizeOptionalString(payload?.launchId);
  if (launchId) {
    return (await getLaunch(launchId, kvsImpl)) ?? null;
  }

  const versionName = normalizeOptionalString(payload?.versionName);
  if (!versionName) {
    return null;
  }

  const projectKey = normalizeOptionalString(payload?.projectKey);
  const launches = await listLaunches(kvsImpl);
  const targetVersion = versionName.toLowerCase();
  const targetProject = projectKey ? projectKey.toLowerCase() : null;

  return (
    launches.find((launch) => {
      const nameMatches =
        typeof launch?.name === 'string' &&
        launch.name.trim().toLowerCase() === targetVersion;
      if (!nameMatches) {
        return false;
      }
      if (!targetProject) {
        return true;
      }
      return (
        typeof launch?.projectKey === 'string' &&
        launch.projectKey.trim().toLowerCase() === targetProject
      );
    }) ?? null
  );
}

async function getSourceIssueKeys(launchId, kvsImpl, targetDepartment = null) {
  const impacts = await listImpactItems(launchId, kvsImpl);
  return impacts
    .filter((item) => {
      if (item.customerFacing !== true) {
        return false;
      }
      if (!targetDepartment) {
        return true;
      }
      return (
        Array.isArray(item.departments) &&
        item.departments.some(
          (d) => typeof d === 'string' && d.trim().toLowerCase() === targetDepartment
        )
      );
    })
    .map((item) => item.issueKey);
}

/**
 * Rovo action handler: return readiness status for a resolved Launch,
 * or the Readiness Board summary when no specific Launch is requested.
 *
 * @param {{ launchId?: string, projectKey?: string, versionName?: string }} [payload]
 * @param {{ kvsImpl?: { get: (key: string) => Promise<any>, set: (key: string, value: any) => Promise<void> } }} [options]
 */
export async function handleGetLaunchStatus(
  payload = {},
  { kvsImpl = kvs } = {}
) {
  const hasLaunchQuery = Boolean(
    normalizeOptionalString(payload?.launchId) ||
      normalizeOptionalString(payload?.versionName)
  );
  const projectFilter = normalizeOptionalString(payload?.projectKey);
  const launch = await resolveLaunch(payload, kvsImpl);

  if (!launch) {
    if (hasLaunchQuery) {
      return {
        ok: false,
        message: 'Launch not found.',
      };
    }
    const board = await getReadinessBoard(kvsImpl);
    const launches = projectFilter
      ? board.launches.filter(
          (l) =>
            typeof l.projectKey === 'string' &&
            l.projectKey.toLowerCase() === projectFilter.toLowerCase()
        )
      : board.launches;
    return {
      ok: true,
      departments: board.departments,
      launches,
    };
  }

  const [readiness, sourceIssueKeys] = await Promise.all([
    getLaunchReadiness(launch.launchId, kvsImpl),
    getSourceIssueKeys(launch.launchId, kvsImpl),
  ]);
  return {
    ok: true,
    launchId: launch.launchId,
    name: launch.name ?? launch.versionId ?? launch.launchId,
    projectKey: launch.projectKey ?? null,
    status: launch.status,
    releaseDate: launch.releaseDate ?? null,
    sourceIssueKeys,
    overall: readiness.overall,
    byDepartment: readiness.byDepartment.map(
      ({ department, done, required, scorePercent, color }) => ({
        department,
        done,
        required,
        scorePercent,
        color,
      })
    ),
  };
}

/**
 * Rovo action handler: list incomplete ReadinessItems for a Launch,
 * optionally filtered by department.
 *
 * @param {{ launchId?: string, projectKey?: string, versionName?: string, department?: string }} [payload]
 * @param {{ kvsImpl?: { get: (key: string) => Promise<any>, set: (key: string, value: any) => Promise<void> } }} [options]
 */
export async function handleListMissingReadiness(
  payload = {},
  { kvsImpl = kvs } = {}
) {
  const launch = await resolveLaunch(payload, kvsImpl);
  if (!launch) {
    return {
      ok: false,
      message: 'Launch not found.',
    };
  }

  const department = normalizeOptionalString(payload?.department);
  const targetDepartment = department ? department.toLowerCase() : null;
  const [readiness, sourceIssueKeys] = await Promise.all([
    getLaunchReadiness(launch.launchId, kvsImpl),
    getSourceIssueKeys(launch.launchId, kvsImpl, targetDepartment),
  ]);

  const missingItems = readiness.items
    .filter((item) => {
      if (item.status === 'done') {
        return false;
      }
      if (!targetDepartment) {
        return true;
      }
      return (
        typeof item.department === 'string' &&
        item.department.trim().toLowerCase() === targetDepartment
      );
    })
    .map((item) => ({
      department: item.department,
      taskType: item.taskType,
      status: item.status,
      required: item.required,
      gtmIssueKey: item.gtmIssueKey ?? null,
    }));

  return {
    ok: true,
    launchId: launch.launchId,
    launchName: launch.name ?? launch.versionId ?? launch.launchId,
    sourceIssueKeys,
    missingCount: missingItems.length,
    missingItems,
  };
}

/**
 * Rovo action handler: idempotently create missing Jira GTM tasks for a Launch.
 *
 * @param {{ launchId?: string, projectKey?: string, versionName?: string }} [payload]
 * @param {{ requestJira?: Function, kvsImpl?: { get: (key: string) => Promise<any>, set: (key: string, value: any) => Promise<void> } }} [options]
 */
export async function handleCreateMissingGtmTasks(
  payload = {},
  { requestJira, kvsImpl = kvs } = {}
) {
  const launch = await resolveLaunch(payload, kvsImpl);
  if (!launch) {
    return {
      ok: false,
      message: 'Launch not found.',
    };
  }

  const result = await createMissingGtmTasks({
    launchId: launch.launchId,
    requestJira,
    kvsImpl,
  });

  return {
    ok: true,
    ...result,
  };
}

/**
 * Rovo action handler: validate and save a Markdown asset draft for a Launch.
 *
 * @param {{ launchId?: string, projectKey?: string, versionName?: string, type?: string, content?: string }} [payload]
 * @param {{ kvsImpl?: { get: (key: string) => Promise<any>, set: (key: string, value: any) => Promise<void> } }} [options]
 */
export async function handleSaveAssetDraft(
  payload = {},
  { kvsImpl = kvs } = {}
) {
  const launch = await resolveLaunch(payload, kvsImpl);
  if (!launch) {
    return {
      ok: false,
      message: 'Launch not found.',
    };
  }

  const type = normalizeOptionalString(payload?.type);
  if (!type || !ASSET_TYPES.includes(type)) {
    return {
      ok: false,
      message: `type must be one of: ${ASSET_TYPES.join(', ')}`,
    };
  }

  const content = typeof payload?.content === 'string' ? payload.content : '';
  if (content.trim().length === 0) {
    return {
      ok: false,
      message: 'content must be a non-empty string.',
    };
  }

  const asset = await updateAssetContent(
    {
      launchId: launch.launchId,
      type,
      content,
      status: 'draft',
    },
    kvsImpl
  );

  return {
    ok: true,
    launchId: launch.launchId,
    asset,
  };
}
