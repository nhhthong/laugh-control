import { asApp, route } from '@forge/api';
import { getSettings } from '../storage/settings.js';
import { upsertLaunch } from '../storage/entities.js';
import { readResponseBody } from '../spike/http-helpers.js';

const MS_PER_DAY = 86_400_000;

function toUtcDayMs(value) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
}

/**
 * Compute integer days until releaseDate relative to now (UTC date-only).
 * Returns null if releaseDate is missing or invalid.
 *
 * @param {string | Date | null | undefined} releaseDate
 * @param {Date | string} [now]
 * @returns {number | null}
 */
export function computeTMinusDays(releaseDate, now = new Date()) {
  if (!releaseDate) {
    return null;
  }
  const targetDay = toUtcDayMs(releaseDate);
  const nowDay = toUtcDayMs(now);
  if (targetDay === null || nowDay === null) {
    return null;
  }
  return Math.round((targetDay - nowDay) / MS_PER_DAY);
}

/**
 * Classify a Jira version into a Launch status or null if outside lookaheadDays.
 *
 * @param {Record<string, any>} version
 * @param {number} lookaheadDays
 * @param {Date | string} [now]
 * @returns {'upcoming' | 'released' | 'archived' | null}
 */
export function classifyVersionStatus(version, lookaheadDays, now = new Date()) {
  if (!version || typeof version !== 'object') {
    return null;
  }
  if (version.released === true) {
    return 'released';
  }
  if (version.archived === true) {
    return 'archived';
  }
  const tMinusDays = computeTMinusDays(version.releaseDate, now);
  if (tMinusDays !== null && tMinusDays <= lookaheadDays) {
    return 'upcoming';
  }
  return null;
}

/**
 * Scan Jira versions for all watchedProjects in Settings and upsert matching Launches.
 *
 * @param {object} [options]
 * @param {(path: any, init?: any) => Promise<any>} [options.requestJira]
 * @param {{ get: (key: string) => Promise<any>, set: (key: string, value: any) => Promise<void> }} [options.kvsImpl]
 * @param {Date | string} [options.now]
 * @returns {Promise<{ scannedProjects: string[], launches: object[], errors: object[] }>}
 */
export async function scanWatchedProjects({
  requestJira,
  kvsImpl,
  now,
} = {}) {
  const settings = await getSettings(kvsImpl);
  const client = requestJira ?? ((path, init) => asApp().requestJira(path, init));
  const scanTime = now instanceof Date ? now : new Date(now ?? Date.now());
  const lastScannedAt = scanTime.toISOString();

  const launches = [];
  const errors = [];

  for (const projectKey of settings.watchedProjects) {
    try {
      const response = await client(
        route`/rest/api/3/project/${projectKey}/versions`,
        {
          headers: { Accept: 'application/json' },
        }
      );

      if (!response?.ok) {
        const body = await readResponseBody(response);
        errors.push({
          projectKey,
          status: response?.status ?? 0,
          error: body || `HTTP ${response?.status ?? 0}`,
        });
        continue;
      }

      const versions = await response.json();
      if (!Array.isArray(versions)) {
        continue;
      }

      for (const version of versions) {
        if (!version?.id) {
          continue;
        }
        const status = classifyVersionStatus(
          version,
          settings.lookaheadDays,
          scanTime
        );
        if (!status) {
          continue;
        }

        const record = await upsertLaunch(
          {
            launchId: `${projectKey}:${version.id}`,
            versionId: String(version.id),
            projectKey,
            name: version.name ?? null,
            releaseDate: version.releaseDate ?? null,
            status,
            lastScannedAt,
          },
          kvsImpl
        );

        launches.push({
          ...record,
          tMinusDays: computeTMinusDays(record.releaseDate, scanTime),
        });
      }
    } catch (err) {
      errors.push({
        projectKey,
        status: err?.status ?? 0,
        error: err?.message ?? String(err),
      });
    }
  }

  return {
    scannedProjects: settings.watchedProjects,
    launches,
    errors,
  };
}
