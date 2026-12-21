import { asApp, route } from '@forge/api';
import { kvs } from '@forge/kvs';
import { getSettings, saveSettings } from '../storage/settings.js';
import { isNonEmptyString } from '../storage/validation.js';
import { scanWatchedProjects } from '../radar/scanner.js';
import { scanLaunchImpact } from '../radar/impact.js';
import { syncReadinessChecklist } from '../readiness/score.js';
import { generateLaunchAssets } from '../assets/generator.js';
import { readResponseBody } from '../spike/http-helpers.js';

export const DEMO_LABEL = 'lc-demo';
export const DEMO_META_KEY = 'demo:seed-meta';

export const DEMO_VERSIONS = [
  {
    name: 'v2.4.0',
    offsetDays: 5,
    description: 'Launch Control demo release (T-5d)',
  },
  {
    name: 'v2.5.0',
    offsetDays: 12,
    description: 'Launch Control demo release (T-12d)',
  },
];

export const DEMO_ISSUES = [
  {
    versionName: 'v2.4.0',
    summary: 'New self-serve workspace onboarding flow',
    description:
      'Guided onboarding wizard for new customer workspaces with interactive setup checklist.',
    labels: [DEMO_LABEL, 'customer-facing'],
  },
  {
    versionName: 'v2.4.0',
    summary: 'Introduce Pro tier usage-based pricing limits',
    description:
      'Updated Pro plan pricing tiers and usage metering notifications across customer accounts.',
    labels: [DEMO_LABEL, 'pricing', 'customer-facing'],
  },
  {
    versionName: 'v2.4.0',
    summary: 'Deprecate legacy v1 webhook payload format',
    description:
      'Breaking change removing deprecated v1 webhook fields; customers must migrate to v2 schema.',
    labels: [DEMO_LABEL, 'breaking-change'],
  },
  {
    versionName: 'v2.5.0',
    summary: 'Add GDPR data export and retention controls',
    description:
      'Self-service privacy controls for customer data export and configurable retention policies.',
    labels: [DEMO_LABEL, 'privacy', 'customer-facing'],
  },
  {
    versionName: 'v2.5.0',
    summary: 'Updated enterprise seat billing and invoice breakdown',
    description:
      'Detailed line-item seat pricing and proration summary on enterprise monthly invoices.',
    labels: [DEMO_LABEL, 'pricing'],
  },
];

const LAUNCHES_INDEX_KEY = 'launches:index';
const SCOPED_ENTITY_PREFIXES = ['impact', 'readiness', 'asset'];

function escapeJqlValue(value) {
  return String(value).replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

function formatUtcDateOffset(baseDate, offsetDays) {
  const date = baseDate instanceof Date ? baseDate : new Date(baseDate);
  const utc = new Date(
    Date.UTC(
      date.getUTCFullYear(),
      date.getUTCMonth(),
      date.getUTCDate() + offsetDays
    )
  );
  return utc.toISOString().slice(0, 10);
}

function toJiraProjectId(id) {
  const str = String(id);
  return /^\d+$/.test(str) ? Number(str) : str;
}

async function deleteKvsKey(store, key) {
  if (typeof store.delete === 'function') {
    await store.delete(key);
  } else {
    await store.set(key, null);
  }
}

async function fetchProjectByKey(projectKey, client) {
  const response = await client(route`/rest/api/3/project/${projectKey}`, {
    headers: { Accept: 'application/json' },
  });
  if (!response?.ok) {
    return null;
  }
  const data = await response.json();
  if (!data?.id || !data?.key) {
    return null;
  }
  return { id: String(data.id), key: String(data.key) };
}

async function searchIssuesByJql(jql, fields, client) {
  const issues = [];
  let nextPageToken = null;
  for (let page = 0; page < 20; page += 1) {
    const searchRoute = nextPageToken
      ? route`/rest/api/3/search/jql?jql=${jql}&fields=${fields}&nextPageToken=${nextPageToken}`
      : route`/rest/api/3/search/jql?jql=${jql}&fields=${fields}`;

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
  return issues;
}

/**
 * Resolve the target Jira engineering project and GTM project key for demo seeding.
 *
 * @param {object} [options]
 * @param {string} [options.projectKey]
 * @param {string} [options.gtmProjectKey]
 * @param {(path: any, init?: any) => Promise<any>} [options.requestJira]
 * @param {{ get: (key: string) => Promise<any> }} [options.kvsImpl]
 * @returns {Promise<{ id: string, key: string, gtmProjectKey: string }>}
 */
export async function resolveTargetProject({
  projectKey,
  gtmProjectKey,
  requestJira,
  kvsImpl = kvs,
} = {}) {
  const client = requestJira ?? ((path, init) => asApp().requestJira(path, init));
  const settings = await getSettings(kvsImpl);

  let resolved = null;

  if (isNonEmptyString(projectKey)) {
    resolved = await fetchProjectByKey(projectKey.trim(), client);
  }

  if (!resolved) {
    for (const watchedKey of settings.watchedProjects) {
      resolved = await fetchProjectByKey(watchedKey, client);
      if (resolved) {
        break;
      }
    }
  }

  if (!resolved) {
    const response = await client(route`/rest/api/3/project/search?maxResults=5`, {
      headers: { Accept: 'application/json' },
    });
    if (response?.ok) {
      const data = await response.json();
      const projects = Array.isArray(data?.values)
        ? data.values
        : Array.isArray(data)
          ? data
          : [];
      const first = projects.find((project) => project?.id && project?.key);
      if (first) {
        resolved = { id: String(first.id), key: String(first.key) };
      }
    }
  }

  if (!resolved) {
    throw new Error('No accessible Jira project found for demo seeding');
  }

  const candidateGtmKey = isNonEmptyString(gtmProjectKey)
    ? gtmProjectKey.trim()
    : settings.gtmProjectKey;

  let resolvedGtmKey = resolved.key;
  if (isNonEmptyString(candidateGtmKey)) {
    if (candidateGtmKey === resolved.key) {
      resolvedGtmKey = resolved.key;
    } else {
      const gtmProject = await fetchProjectByKey(candidateGtmKey, client);
      resolvedGtmKey = gtmProject ? gtmProject.key : resolved.key;
    }
  }

  return {
    id: resolved.id,
    key: resolved.key,
    gtmProjectKey: resolvedGtmKey,
  };
}

/**
 * Idempotently seed 2 demo Jira versions, lc-demo issues, and Launch Control KVS state.
 *
 * @param {object} [options]
 * @param {string} [options.projectKey]
 * @param {string} [options.gtmProjectKey]
 * @param {(path: any, init?: any) => Promise<any>} [options.requestJira]
 * @param {{ get: (key: string) => Promise<any>, set: (key: string, value: any) => Promise<void>, delete?: (key: string) => Promise<void> }} [options.kvsImpl]
 * @param {Date | string} [options.now]
 * @returns {Promise<{ ok: true, projectKey: string, gtmProjectKey: string, createdVersions: string[], existingVersions: string[], createdIssues: string[], skippedIssues: string[], launchIds: string[] }>}
 */
export async function seedDemoData({
  projectKey,
  gtmProjectKey,
  requestJira,
  kvsImpl = kvs,
  now = new Date(),
} = {}) {
  const client = requestJira ?? ((path, init) => asApp().requestJira(path, init));
  const scanTime = now instanceof Date ? now : new Date(now);

  const target = await resolveTargetProject({
    projectKey,
    gtmProjectKey,
    requestJira: client,
    kvsImpl,
  });

  const currentSettings = await getSettings(kvsImpl);
  const watchedProjects = currentSettings.watchedProjects.includes(target.key)
    ? currentSettings.watchedProjects
    : [...currentSettings.watchedProjects, target.key];

  await saveSettings(
    {
      watchedProjects,
      gtmProjectKey: target.gtmProjectKey,
    },
    kvsImpl
  );

  const versionsResponse = await client(
    route`/rest/api/3/project/${target.key}/versions`,
    { headers: { Accept: 'application/json' } }
  );
  if (!versionsResponse?.ok) {
    const body = await readResponseBody(versionsResponse);
    throw new Error(
      `Failed to fetch project versions (${versionsResponse?.status ?? 0}): ${body || 'Unknown error'}`
    );
  }

  const projectVersions = await versionsResponse.json();
  const existingByName = new Map(
    (Array.isArray(projectVersions) ? projectVersions : [])
      .filter((v) => v?.name && v?.id)
      .map((v) => [v.name, { id: String(v.id), name: String(v.name) }])
  );

  const createdVersions = [];
  const existingVersions = [];
  const versionByName = new Map();

  for (const demoVersion of DEMO_VERSIONS) {
    const existing = existingByName.get(demoVersion.name);
    if (existing) {
      existingVersions.push(existing.name);
      versionByName.set(demoVersion.name, existing);
      continue;
    }

    const createResponse = await client(route`/rest/api/3/version`, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: demoVersion.name,
        projectId: toJiraProjectId(target.id),
        releaseDate: formatUtcDateOffset(scanTime, demoVersion.offsetDays),
        description: demoVersion.description,
      }),
    });

    if (!createResponse?.ok) {
      const body = await readResponseBody(createResponse);
      throw new Error(
        `Failed to create demo version ${demoVersion.name} (${createResponse?.status ?? 0}): ${body || 'Unknown error'}`
      );
    }

    const created = await createResponse.json();
    const versionInfo = {
      id: String(created.id),
      name: String(created.name ?? demoVersion.name),
    };
    createdVersions.push(versionInfo.name);
    versionByName.set(demoVersion.name, versionInfo);
  }

  const existingIssuesJql = `project = "${escapeJqlValue(target.key)}" AND labels = "${DEMO_LABEL}"`;
  const existingIssues = await searchIssuesByJql(
    existingIssuesJql,
    'summary,labels,fixVersions',
    client
  );
  const existingBySummary = new Map(
    existingIssues
      .filter((issue) => issue?.key && typeof issue?.fields?.summary === 'string')
      .map((issue) => [issue.fields.summary.trim(), issue.key])
  );

  const createdIssues = [];
  const skippedIssues = [];

  for (const demoIssue of DEMO_ISSUES) {
    const trimmedSummary = demoIssue.summary.trim();
    const existingKey = existingBySummary.get(trimmedSummary);
    if (existingKey) {
      skippedIssues.push(existingKey);
      continue;
    }

    const version = versionByName.get(demoIssue.versionName);
    const issueResponse = await client(route`/rest/api/3/issue`, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        fields: {
          project: { key: target.key },
          summary: demoIssue.summary,
          issuetype: { name: 'Task' },
          fixVersions: version ? [{ id: version.id }] : [],
          labels: [...demoIssue.labels],
          description: {
            type: 'doc',
            version: 1,
            content: [
              {
                type: 'paragraph',
                content: [{ type: 'text', text: demoIssue.description }],
              },
            ],
          },
        },
      }),
    });

    if (!issueResponse?.ok) {
      const body = await readResponseBody(issueResponse);
      throw new Error(
        `Failed to create demo issue "${demoIssue.summary}" (${issueResponse?.status ?? 0}): ${body || 'Unknown error'}`
      );
    }

    const created = await issueResponse.json();
    const issueKey = String(created.key);
    createdIssues.push(issueKey);
    existingBySummary.set(trimmedSummary, issueKey);
  }

  await scanWatchedProjects({
    requestJira: client,
    kvsImpl,
    now: scanTime,
  });

  const versionIds = DEMO_VERSIONS.map((v) => versionByName.get(v.name)?.id).filter(
    Boolean
  );
  const launchIds = versionIds.map((versionId) => `${target.key}:${versionId}`);

  for (const launchId of launchIds) {
    await scanLaunchImpact({ launchId, requestJira: client, kvsImpl });
    await syncReadinessChecklist(launchId, kvsImpl);
    await generateLaunchAssets({ launchId, requestJira: client, kvsImpl });
  }

  await kvsImpl.set(DEMO_META_KEY, {
    projectKey: target.key,
    gtmProjectKey: target.gtmProjectKey,
    versionIds,
    launchIds,
    seededAt: scanTime.toISOString(),
  });

  return {
    ok: true,
    projectKey: target.key,
    gtmProjectKey: target.gtmProjectKey,
    createdVersions,
    existingVersions,
    createdIssues,
    skippedIssues,
    launchIds,
  };
}

/**
 * Cleanly remove all lc-demo Jira issues, demo versions, and demo Launch Control KVS state.
 * Idempotent: running when nothing is seeded succeeds with empty result lists and 0 errors.
 *
 * @param {object} [options]
 * @param {string} [options.projectKey]
 * @param {(path: any, init?: any) => Promise<any>} [options.requestJira]
 * @param {{ get: (key: string) => Promise<any>, set: (key: string, value: any) => Promise<void>, delete?: (key: string) => Promise<void> }} [options.kvsImpl]
 * @returns {Promise<{ ok: true, deletedIssues: string[], deletedVersions: string[], removedLaunches: string[] }>}
 */
export async function resetDemoData({
  projectKey,
  requestJira,
  kvsImpl = kvs,
} = {}) {
  const client = requestJira ?? ((path, init) => asApp().requestJira(path, init));
  const meta = (await kvsImpl.get(DEMO_META_KEY)) ?? null;
  const settings = await getSettings(kvsImpl);

  const scopedProjectKey = isNonEmptyString(projectKey)
    ? projectKey.trim()
    : isNonEmptyString(meta?.projectKey)
      ? meta.projectKey.trim()
      : settings.watchedProjects.length === 1
        ? settings.watchedProjects[0]
        : null;

  const jql = scopedProjectKey
    ? `project = "${escapeJqlValue(scopedProjectKey)}" AND labels = "${DEMO_LABEL}"`
    : `labels = "${DEMO_LABEL}"`;

  const demoIssues = await searchIssuesByJql(jql, 'summary', client);
  const deletedIssues = [];

  for (const issue of demoIssues) {
    if (!issue?.key) {
      continue;
    }
    const response = await client(route`/rest/api/3/issue/${issue.key}`, {
      method: 'DELETE',
      headers: { Accept: 'application/json' },
    });
    if (response?.status === 404) {
      continue;
    }
    if (!response?.ok) {
      const body = await readResponseBody(response);
      throw new Error(
        `Failed to delete demo issue ${issue.key} (${response?.status ?? 0}): ${body || 'Unknown error'}`
      );
    }
    deletedIssues.push(String(issue.key));
  }

  const versionIds = Array.isArray(meta?.versionIds) ? meta.versionIds : [];
  const deletedVersions = [];

  for (const versionId of versionIds) {
    if (!versionId) {
      continue;
    }
    const response = await client(route`/rest/api/3/version/${String(versionId)}`, {
      method: 'DELETE',
      headers: { Accept: 'application/json' },
    });
    if (response?.status === 404) {
      continue;
    }
    if (!response?.ok) {
      const body = await readResponseBody(response);
      throw new Error(
        `Failed to delete demo version ${versionId} (${response?.status ?? 0}): ${body || 'Unknown error'}`
      );
    }
    deletedVersions.push(String(versionId));
  }

  const demoLaunchIds = Array.isArray(meta?.launchIds) ? meta.launchIds : [];
  const removedLaunches = [];

  if (demoLaunchIds.length > 0) {
    const demoLaunchSet = new Set(demoLaunchIds);
    const storedIndex = await kvsImpl.get(LAUNCHES_INDEX_KEY);
    const currentIndex = Array.isArray(storedIndex) ? storedIndex : [];
    const remainingIndex = currentIndex.filter((id) => !demoLaunchSet.has(id));
    if (remainingIndex.length !== currentIndex.length) {
      await kvsImpl.set(LAUNCHES_INDEX_KEY, remainingIndex);
    }

    for (const launchId of demoLaunchIds) {
      const hadLaunch =
        currentIndex.includes(launchId) ||
        Boolean(await kvsImpl.get(`launch:${launchId}`));

      await deleteKvsKey(kvsImpl, `launch:${launchId}`);

      for (const prefix of SCOPED_ENTITY_PREFIXES) {
        const idxKey = `${prefix}:index:${launchId}`;
        const itemIds = await kvsImpl.get(idxKey);
        if (Array.isArray(itemIds)) {
          for (const itemId of itemIds) {
            await deleteKvsKey(kvsImpl, `${prefix}:${launchId}:${itemId}`);
          }
        }
        await deleteKvsKey(kvsImpl, idxKey);
      }

      if (hadLaunch) {
        removedLaunches.push(launchId);
      }
    }
  }

  if (meta !== null) {
    await deleteKvsKey(kvsImpl, DEMO_META_KEY);
  }

  return {
    ok: true,
    deletedIssues,
    deletedVersions,
    removedLaunches,
  };
}
