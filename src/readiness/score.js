import { kvs } from '@forge/kvs';
import {
  getLaunch,
  listImpactItems,
  listReadinessItems,
  upsertReadinessItem,
} from '../storage/entities.js';
import { DEFAULT_SETTINGS, getSettings } from '../storage/settings.js';
import { requireNonEmptyString } from '../storage/validation.js';
import { computeTMinusDays } from '../radar/scanner.js';

const DEFAULT_FALLBACK_TASKS = ['Launch prep'];

/**
 * Compute readiness traffic-light color from score, T-minus days, and thresholds.
 *
 * @param {object} params
 * @param {number} params.scorePercent
 * @param {number | null | undefined} params.tMinusDays
 * @param {{ redDays: number, yellowDays: number }} [params.thresholds]
 * @param {number} params.totalRequired
 * @returns {'green' | 'yellow' | 'red'}
 */
export function computeColorStatus({
  scorePercent,
  tMinusDays,
  thresholds = DEFAULT_SETTINGS.thresholds,
  totalRequired,
}) {
  if (totalRequired === 0 || scorePercent === 100) {
    return 'green';
  }
  if (typeof tMinusDays === 'number' && Number.isFinite(tMinusDays)) {
    if (tMinusDays <= thresholds.redDays) {
      return 'red';
    }
    if (tMinusDays <= thresholds.yellowDays) {
      return 'yellow';
    }
  }
  return 'green';
}

function summarizeBucket(items, tMinusDays, thresholds) {
  const requiredItems = items.filter((item) => item.required === true);
  const required = requiredItems.length;
  const done = requiredItems.filter((item) => item.status === 'done').length;
  const scorePercent =
    required === 0 ? 100 : Math.round((done / required) * 100);
  const color = computeColorStatus({
    scorePercent,
    tMinusDays,
    thresholds,
    totalRequired: required,
  });
  return { done, required, scorePercent, color };
}

/**
 * Initialize missing ReadinessItem records for all customer-facing affected
 * departments of a Launch without overwriting existing items.
 *
 * @param {string} launchId
 * @param {{ get: (key: string) => Promise<any>, set: (key: string, value: any) => Promise<void> }} [kvsImpl]
 * @returns {Promise<object[]>}
 */
export async function syncReadinessChecklist(launchId, kvsImpl = kvs) {
  const normalizedLaunchId = requireNonEmptyString(launchId, 'launchId');
  const launch = await getLaunch(normalizedLaunchId, kvsImpl);
  if (!launch) {
    throw new Error(`Launch not found: ${normalizedLaunchId}`);
  }

  const [settings, impactItems, existingItems] = await Promise.all([
    getSettings(kvsImpl),
    listImpactItems(normalizedLaunchId, kvsImpl),
    listReadinessItems(normalizedLaunchId, kvsImpl),
  ]);

  const affectedDepartments = new Set();
  for (const impact of impactItems) {
    if (impact?.customerFacing !== true || !Array.isArray(impact.departments)) {
      continue;
    }
    for (const dept of impact.departments) {
      if (typeof dept === 'string' && dept.trim().length > 0) {
        affectedDepartments.add(dept.trim());
      }
    }
  }

  const existingKeys = new Set(
    existingItems.map((item) => `${item.department}:${item.taskType}`)
  );
  const allItems = [...existingItems];

  for (const department of affectedDepartments) {
    const configured = settings.checklistByDepartment?.[department];
    const tasks =
      Array.isArray(configured) && configured.length > 0
        ? configured
        : DEFAULT_FALLBACK_TASKS;

    for (const taskType of tasks) {
      const key = `${department}:${taskType}`;
      if (existingKeys.has(key)) {
        continue;
      }
      const created = await upsertReadinessItem(
        {
          launchId: normalizedLaunchId,
          department,
          taskType,
          required: true,
          gtmIssueKey: null,
          status: 'todo',
        },
        kvsImpl
      );
      existingKeys.add(key);
      allItems.push(created);
    }
  }

  return allItems;
}

/**
 * Compute per-department and overall readiness summary from a Launch and its ReadinessItems.
 *
 * @param {object} params
 * @param {object} params.launch
 * @param {object[]} params.items
 * @param {{ redDays: number, yellowDays: number }} [params.thresholds]
 * @param {Date | string} [params.now]
 * @returns {{ launch: object, overall: object, byDepartment: object[], items: object[] }}
 */
export function computeReadinessSummary({
  launch,
  items,
  thresholds = DEFAULT_SETTINGS.thresholds,
  now = new Date(),
}) {
  const tMinusDays = computeTMinusDays(launch?.releaseDate, now);
  const grouped = new Map();

  for (const item of items) {
    const list = grouped.get(item.department);
    if (list) {
      list.push(item);
    } else {
      grouped.set(item.department, [item]);
    }
  }

  const byDepartment = [];
  for (const [department, deptItems] of grouped.entries()) {
    const summary = summarizeBucket(deptItems, tMinusDays, thresholds);
    byDepartment.push({
      department,
      ...summary,
      items: deptItems,
    });
  }

  const overallSummary = summarizeBucket(items, tMinusDays, thresholds);

  return {
    launch,
    overall: {
      ...overallSummary,
      tMinusDays,
    },
    byDepartment,
    items,
  };
}

/**
 * Sync readiness checklist for a Launch and return its readiness scores and color status.
 *
 * @param {string} launchId
 * @param {{ get: (key: string) => Promise<any>, set: (key: string, value: any) => Promise<void> }} [kvsImpl]
 * @param {Date | string} [now]
 * @returns {Promise<{ launch: object, overall: object, byDepartment: object[], items: object[] }>}
 */
export async function getLaunchReadiness(
  launchId,
  kvsImpl = kvs,
  now = new Date()
) {
  const normalizedLaunchId = requireNonEmptyString(launchId, 'launchId');
  const launch = await getLaunch(normalizedLaunchId, kvsImpl);
  if (!launch) {
    throw new Error(`Launch not found: ${normalizedLaunchId}`);
  }

  const settings = await getSettings(kvsImpl);
  const items = await syncReadinessChecklist(normalizedLaunchId, kvsImpl);

  return computeReadinessSummary({
    launch,
    items,
    thresholds: settings.thresholds,
    now,
  });
}
