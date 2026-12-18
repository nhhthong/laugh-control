import { kvs } from '@forge/kvs';
import { listLaunches } from '../storage/entities.js';
import { getSettings } from '../storage/settings.js';
import { computeTMinusDays } from '../radar/scanner.js';
import { getLaunchReadiness } from './score.js';

const STATUS_RANK = {
  upcoming: 0,
  released: 1,
  archived: 2,
};

function getStatusRank(status) {
  return Object.prototype.hasOwnProperty.call(STATUS_RANK, status)
    ? STATUS_RANK[status]
    : 3;
}

function compareLaunches(a, b, now) {
  const rankDiff = getStatusRank(a.status) - getStatusRank(b.status);
  if (rankDiff !== 0) {
    return rankDiff;
  }

  const aTMinus = computeTMinusDays(a.releaseDate, now);
  const bTMinus = computeTMinusDays(b.releaseDate, now);
  const aHasDate = typeof aTMinus === 'number' && Number.isFinite(aTMinus);
  const bHasDate = typeof bTMinus === 'number' && Number.isFinite(bTMinus);

  if (aHasDate && bHasDate && aTMinus !== bTMinus) {
    return a.status === 'released' ? bTMinus - aTMinus : aTMinus - bTMinus;
  }
  if (aHasDate !== bHasDate) {
    return aHasDate ? -1 : 1;
  }

  const aLabel = a.name ?? a.launchId ?? '';
  const bLabel = b.name ?? b.launchId ?? '';
  return aLabel.localeCompare(bLabel);
}

/**
 * Aggregate all tracked Launches with per-department readiness scores,
 * T-minus countdowns, and traffic-light colors for the Readiness Board.
 *
 * @param {{ get: (key: string) => Promise<any>, set: (key: string, value: any) => Promise<void> }} [kvsImpl]
 * @param {Date | string} [now]
 * @returns {Promise<{ departments: string[], launches: object[] }>}
 */
export async function getReadinessBoard(kvsImpl = kvs, now = new Date()) {
  const [settings, launches] = await Promise.all([
    getSettings(kvsImpl),
    listLaunches(kvsImpl),
  ]);

  const sortedLaunches = [...launches].sort((a, b) => compareLaunches(a, b, now));

  const boardLaunches = await Promise.all(
    sortedLaunches.map(async (launch) => {
      const readiness = await getLaunchReadiness(launch.launchId, kvsImpl, now);
      return {
        launchId: launch.launchId,
        name: launch.name ?? launch.versionId ?? launch.launchId,
        projectKey: launch.projectKey ?? null,
        status: launch.status,
        releaseDate: launch.releaseDate ?? null,
        tMinusDays: readiness.overall.tMinusDays,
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
    })
  );

  return {
    departments: settings.departments,
    launches: boardLaunches,
  };
}
