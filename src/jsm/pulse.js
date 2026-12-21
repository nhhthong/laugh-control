import { asApp, route } from '@forge/api';
import {
  getLaunch,
  listLaunches,
  listPulseSnapshots,
  upsertPulseSnapshot,
} from '../storage/entities.js';
import { requireNonEmptyString } from '../storage/validation.js';
import { readResponseBody } from '../spike/http-helpers.js';

export const POST_WINDOW_DAYS = 7;
export const BASELINE_WINDOW_DAYS = 14;
export const SPIKE_RATIO_THRESHOLD = 1.5;
export const MIN_ALERT_TICKETS = 3;

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function round2(value) {
  return Math.round(value * 100) / 100;
}

function getHttpStatus(response) {
  return typeof response?.status === 'number' ? response.status : null;
}

function isOkResponse(response, httpStatus) {
  return httpStatus === 200 || response?.ok === true;
}

function toUtcMidnight(dateInput) {
  const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(date.getTime())) {
    throw new Error('now must be a valid Date');
  }
  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate())
  );
}

function parseUtcDate(value) {
  if (typeof value !== 'string') {
    return null;
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) {
    return null;
  }
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const parsed = new Date(Date.UTC(year, month, day));
  if (
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() !== month ||
    parsed.getUTCDate() !== day
  ) {
    return null;
  }
  return parsed;
}

function formatUtcDate(date) {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function addUtcDays(date, days) {
  return new Date(date.getTime() + days * MS_PER_DAY);
}

function escapeJqlString(value) {
  return String(value).replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

/**
 * Evaluate whether post-release JSM ticket volume represents a spike compared
 * to the pre-release baseline window.
 *
 * @param {object} [input]
 * @param {number} [input.postReleaseCount]
 * @param {number} [input.baselineCount]
 * @param {number} [input.postDays]
 * @param {number} [input.baselineDays]
 * @returns {{ postReleaseCount: number, baselineCount: number, baselineDailyAvg: number, postDailyAvg: number, ratio: number, alert: boolean }}
 */
export function evaluatePulseSpike({
  postReleaseCount = 0,
  baselineCount = 0,
  postDays = POST_WINDOW_DAYS,
  baselineDays = BASELINE_WINDOW_DAYS,
} = {}) {
  if (
    typeof postReleaseCount !== 'number' ||
    !Number.isFinite(postReleaseCount) ||
    postReleaseCount < 0
  ) {
    throw new Error('postReleaseCount must be a non-negative number');
  }
  if (
    typeof baselineCount !== 'number' ||
    !Number.isFinite(baselineCount) ||
    baselineCount < 0
  ) {
    throw new Error('baselineCount must be a non-negative number');
  }
  if (typeof postDays !== 'number' || !Number.isFinite(postDays) || postDays <= 0) {
    throw new Error('postDays must be a positive number');
  }
  if (
    typeof baselineDays !== 'number' ||
    !Number.isFinite(baselineDays) ||
    baselineDays <= 0
  ) {
    throw new Error('baselineDays must be a positive number');
  }

  const rawPostDailyAvg = postReleaseCount / postDays;
  const rawBaselineDailyAvg = baselineCount / baselineDays;
  const postDailyAvg = round2(rawPostDailyAvg);
  const baselineDailyAvg = round2(rawBaselineDailyAvg);
  const ratio =
    rawBaselineDailyAvg === 0
      ? postReleaseCount > 0
        ? round2(postReleaseCount)
        : 0
      : round2(rawPostDailyAvg / rawBaselineDailyAvg);

  const alert =
    postReleaseCount >= MIN_ALERT_TICKETS &&
    (rawBaselineDailyAvg === 0
      ? postReleaseCount >= MIN_ALERT_TICKETS
      : rawPostDailyAvg >= rawBaselineDailyAvg * SPIKE_RATIO_THRESHOLD);

  return {
    postReleaseCount,
    baselineCount,
    baselineDailyAvg,
    postDailyAvg,
    ratio,
    alert,
  };
}

/**
 * Sort PulseSnapshot records by date ascending and return the latest snapshot.
 *
 * @param {Array<object>} [snapshots]
 * @returns {{ snapshots: Array<object>, latest: object | null }}
 */
export function sortPulseSnapshots(snapshots = []) {
  const sorted = Array.isArray(snapshots)
    ? [...snapshots].sort((a, b) =>
        String(a?.date ?? '').localeCompare(String(b?.date ?? ''))
      )
    : [];
  return {
    snapshots: sorted,
    latest: sorted.length > 0 ? sorted[sorted.length - 1] : null,
  };
}

async function fetchServiceDeskProjectKeys(client) {
  const res = await client(route`/rest/servicedeskapi/servicedesk`, {
    headers: { Accept: 'application/json' },
  });
  const httpStatus = getHttpStatus(res);

  if (!isOkResponse(res, httpStatus)) {
    const bodyText = await readResponseBody(res);
    return {
      ok: false,
      message:
        bodyText ||
        (httpStatus === 403 || httpStatus === 404
          ? `Jira Service Management is unavailable (HTTP ${httpStatus}).`
          : `JSM service desk lookup failed (HTTP ${httpStatus ?? 'unknown'}).`),
    };
  }

  const data = typeof res.json === 'function' ? await res.json() : {};
  const values = Array.isArray(data?.values) ? data.values : [];
  const projectKeys = [
    ...new Set(
      values
        .map((desk) =>
          typeof desk?.projectKey === 'string' ? desk.projectKey.trim() : ''
        )
        .filter(Boolean)
    ),
  ];

  return { ok: true, projectKeys };
}

async function countJqlIssues(client, jql) {
  let count = 0;
  let nextPageToken = null;

  for (let page = 0; page < 20; page += 1) {
    const searchRoute = nextPageToken
      ? route`/rest/api/3/search/jql?jql=${jql}&fields=created&nextPageToken=${nextPageToken}`
      : route`/rest/api/3/search/jql?jql=${jql}&fields=created`;

    const res = await client(searchRoute, {
      headers: { Accept: 'application/json' },
    });
    const httpStatus = getHttpStatus(res);

    if (!isOkResponse(res, httpStatus)) {
      const bodyText = await readResponseBody(res);
      return {
        ok: false,
        message:
          bodyText ||
          `Jira JSM pulse search failed (HTTP ${httpStatus ?? 'unknown'}).`,
      };
    }

    const data = typeof res.json === 'function' ? await res.json() : {};
    if (typeof data?.total === 'number' && Number.isFinite(data.total)) {
      return { ok: true, count: data.total };
    }
    if (Array.isArray(data?.issues)) {
      count += data.issues.length;
    }
    if (!data?.nextPageToken || data?.isLast === true) {
      break;
    }
    nextPageToken = data.nextPageToken;
  }

  return { ok: true, count };
}

/**
 * Compare 7-day post-release JSM ticket volume against the 14-day pre-release
 * baseline for a Launch, persist a PulseSnapshot, and flag spike alerts.
 * Degrades gracefully when JSM is absent (R0.7).
 *
 * @param {object} [options]
 * @param {string} [options.launchId]
 * @param {(path: any, init?: any) => Promise<any>} [options.requestJira]
 * @param {{ get: (key: string) => Promise<any>, set: (key: string, value: any) => Promise<void> }} [options.kvsImpl]
 * @param {Date | string} [options.now]
 * @returns {Promise<{ status: 'ok' | 'unavailable', launchId: string, latest: object | null, snapshots: Array<object>, message?: string }>}
 */
export async function computePostLaunchPulse({
  launchId,
  requestJira,
  kvsImpl,
  now = new Date(),
} = {}) {
  const normalizedLaunchId = requireNonEmptyString(launchId, 'launchId');
  const launch = await getLaunch(normalizedLaunchId, kvsImpl);
  if (!launch) {
    throw new Error(`Launch not found: ${normalizedLaunchId}`);
  }

  const nowMidnight = toUtcMidnight(now);
  const anchorDate = parseUtcDate(launch.releaseDate) ?? nowMidnight;
  const snapshotDate = formatUtcDate(nowMidnight);

  const client = requestJira ?? ((path, init) => asApp().requestJira(path, init));

  try {
    const deskLookup = await fetchServiceDeskProjectKeys(client);
    if (!deskLookup.ok) {
      return {
        status: 'unavailable',
        launchId: normalizedLaunchId,
        latest: null,
        snapshots: [],
        message: deskLookup.message,
      };
    }

    let baselineCount = 0;
    let postReleaseCount = 0;

    if (deskLookup.projectKeys.length > 0) {
      const quotedProjects = deskLookup.projectKeys
        .map((key) => `"${escapeJqlString(key)}"`)
        .join(', ');
      const baselineStartStr = formatUtcDate(
        addUtcDays(anchorDate, -BASELINE_WINDOW_DAYS)
      );
      const anchorStr = formatUtcDate(anchorDate);
      const postEndStr = formatUtcDate(addUtcDays(anchorDate, POST_WINDOW_DAYS));

      const baselineJql = `project in (${quotedProjects}) AND created >= "${baselineStartStr}" AND created < "${anchorStr}"`;
      const postJql = `project in (${quotedProjects}) AND created >= "${anchorStr}" AND created <= "${postEndStr}"`;

      const [baselineRes, postRes] = await Promise.all([
        countJqlIssues(client, baselineJql),
        countJqlIssues(client, postJql),
      ]);

      if (!baselineRes.ok) {
        return {
          status: 'unavailable',
          launchId: normalizedLaunchId,
          latest: null,
          snapshots: [],
          message: baselineRes.message,
        };
      }
      if (!postRes.ok) {
        return {
          status: 'unavailable',
          launchId: normalizedLaunchId,
          latest: null,
          snapshots: [],
          message: postRes.message,
        };
      }

      baselineCount = baselineRes.count;
      postReleaseCount = postRes.count;
    }

    const metrics = evaluatePulseSpike({
      postReleaseCount,
      baselineCount,
      postDays: POST_WINDOW_DAYS,
      baselineDays: BASELINE_WINDOW_DAYS,
    });

    const latest = await upsertPulseSnapshot(
      {
        launchId: normalizedLaunchId,
        date: snapshotDate,
        ...metrics,
      },
      kvsImpl
    );

    const stored = await listPulseSnapshots(normalizedLaunchId, kvsImpl);
    const { snapshots } = sortPulseSnapshots(stored);

    return {
      status: 'ok',
      launchId: normalizedLaunchId,
      latest,
      snapshots,
    };
  } catch (err) {
    return {
      status: 'unavailable',
      launchId: normalizedLaunchId,
      latest: null,
      snapshots: [],
      message: err?.message || 'Jira Service Management is unavailable.',
    };
  }
}

/**
 * Compute post-launch pulse snapshots for all released launches.
 * Catches per-launch errors so a scheduled scan never aborts.
 *
 * @param {object} [options]
 * @param {(path: any, init?: any) => Promise<any>} [options.requestJira]
 * @param {{ get: (key: string) => Promise<any>, set: (key: string, value: any) => Promise<void> }} [options.kvsImpl]
 * @param {Date | string} [options.now]
 * @returns {Promise<Array<{ launchId: string, status: string, alert: boolean, message?: string }>>}
 */
export async function runDailyPulseScan({
  requestJira,
  kvsImpl,
  now = new Date(),
} = {}) {
  const launches = await listLaunches(kvsImpl);
  const results = [];

  for (const launch of launches) {
    if (launch?.status !== 'released') {
      continue;
    }
    try {
      const pulse = await computePostLaunchPulse({
        launchId: launch.launchId,
        requestJira,
        kvsImpl,
        now,
      });
      results.push({
        launchId: launch.launchId,
        status: pulse.status,
        alert: Boolean(pulse.latest?.alert),
        ...(pulse.message ? { message: pulse.message } : {}),
      });
    } catch (err) {
      results.push({
        launchId: launch.launchId,
        status: 'error',
        alert: false,
        message: err?.message || String(err),
      });
    }
  }

  return results;
}
