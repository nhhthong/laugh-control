import {
  getLaunch,
  listAffectedRequests,
  listImpactItems,
  upsertAffectedRequest,
} from '../storage/entities.js';
import { requireNonEmptyString } from '../storage/validation.js';
import { lookupLinkedJsmRequests } from '../spike/jsm-spike.js';

/**
 * Build a deterministic customer-friendly "fixed" reply draft citing the launch
 * and source Jira issue keys. Draft only — never auto-sent to customers.
 *
 * @param {object} [input]
 * @param {string} [input.launchName]
 * @param {string | null} [input.releaseDate]
 * @param {string} [input.requestKey]
 * @param {string | null} [input.organization]
 * @param {string[]} [input.sourceIssueKeys]
 * @returns {string}
 */
export function buildFixedReplyDraft({
  launchName,
  releaseDate,
  requestKey,
  organization,
  sourceIssueKeys,
} = {}) {
  const orgName =
    typeof organization === 'string' && organization.trim().length > 0
      ? organization.trim()
      : null;
  const greeting = orgName ? `Hi ${orgName} team,` : 'Hi there,';
  const releaseLabel =
    typeof launchName === 'string' && launchName.trim().length > 0
      ? launchName.trim()
      : 'our upcoming release';
  const releasePart =
    typeof releaseDate === 'string' && releaseDate.trim().length > 0
      ? ` (scheduled for ${releaseDate.trim()})`
      : '';
  const refPart =
    typeof requestKey === 'string' && requestKey.trim().length > 0
      ? ` regarding ${requestKey.trim()}`
      : '';
  const uniqueIssues = Array.isArray(sourceIssueKeys)
    ? [...new Set(sourceIssueKeys.filter((k) => typeof k === 'string' && k.trim()).map((k) => k.trim()))]
    : [];
  const issueCitations =
    uniqueIssues.length > 0 ? uniqueIssues.map((key) => `[${key}]`).join(', ') : 'None';

  return [
    greeting,
    '',
    `Good news${refPart} — the issue you reported has been fixed in ${releaseLabel}${releasePart}.`,
    '',
    `Related release items: ${issueCitations}`,
    '',
    'Please let us know if you have any questions once the release is live.',
    '',
    '[Draft reply — review and approve before sending manually in JSM]',
  ].join('\n');
}

/**
 * Group AffectedRequest records by organization (null/empty -> 'Unassigned'),
 * sorted by request count descending then organization name ascending.
 *
 * @param {Array<object>} [requests]
 * @returns {Array<{ organization: string, count: number, requests: Array<object> }>}
 */
export function groupRequestsByOrganization(requests = []) {
  if (!Array.isArray(requests) || requests.length === 0) {
    return [];
  }

  const byOrg = new Map();
  for (const req of requests) {
    const org =
      typeof req?.organization === 'string' && req.organization.trim().length > 0
        ? req.organization.trim()
        : 'Unassigned';
    if (!byOrg.has(org)) {
      byOrg.set(org, []);
    }
    byOrg.get(org).push(req);
  }

  return [...byOrg.entries()]
    .map(([organization, orgRequests]) => {
      const sortedRequests = [...orgRequests].sort((a, b) =>
        String(a?.requestKey ?? '').localeCompare(String(b?.requestKey ?? ''))
      );
      return {
        organization,
        count: sortedRequests.length,
        requests: sortedRequests,
      };
    })
    .sort((a, b) => {
      if (b.count !== a.count) {
        return b.count - a.count;
      }
      return a.organization.localeCompare(b.organization);
    });
}

/**
 * Scan JSM customer requests linked to a Launch's impacted issues, deduplicate by
 * requestKey, preserve approved reply drafts, persist to KVS, and return requests
 * grouped by organization. Degrades gracefully when JSM is absent (R0.7).
 *
 * @param {object} [options]
 * @param {string} [options.launchId]
 * @param {(path: any, init?: any) => Promise<any>} [options.requestJira]
 * @param {{ get: (key: string) => Promise<any>, set: (key: string, value: any) => Promise<void> }} [options.kvsImpl]
 * @returns {Promise<{ status: 'ok' | 'unavailable', launchId: string, groups: Array<object>, requests: Array<object>, message?: string }>}
 */
export async function scanAffectedCustomers({
  launchId,
  requestJira,
  kvsImpl,
} = {}) {
  const normalizedLaunchId = requireNonEmptyString(launchId, 'launchId');
  const launch = await getLaunch(normalizedLaunchId, kvsImpl);
  if (!launch) {
    throw new Error(`Launch not found: ${normalizedLaunchId}`);
  }

  const impactItems = await listImpactItems(normalizedLaunchId, kvsImpl);
  if (impactItems.length === 0) {
    return {
      status: 'ok',
      launchId: normalizedLaunchId,
      groups: [],
      requests: [],
    };
  }

  const existingRequests = await listAffectedRequests(normalizedLaunchId, kvsImpl);
  const existingByKey = new Map(
    existingRequests.map((req) => [req.requestKey, req])
  );

  const mergedByKey = new Map();
  let unavailableCount = 0;
  let firstUnavailableMessage = null;

  for (const item of impactItems) {
    const lookup = await lookupLinkedJsmRequests({
      issueKey: item.issueKey,
      requestJira,
    });

    if (lookup.status === 'unavailable') {
      unavailableCount += 1;
      if (!firstUnavailableMessage && lookup.message) {
        firstUnavailableMessage = lookup.message;
      }
      continue;
    }

    for (const req of lookup.requests ?? []) {
      const requestKey =
        typeof req?.requestKey === 'string' ? req.requestKey.trim() : '';
      if (!requestKey) {
        continue;
      }

      if (!mergedByKey.has(requestKey)) {
        mergedByKey.set(requestKey, {
          requestKey,
          organization: req.organization ?? null,
          reporter: req.reporter ?? null,
          sourceIssueKeys: new Set([item.issueKey]),
        });
      } else {
        const current = mergedByKey.get(requestKey);
        current.sourceIssueKeys.add(item.issueKey);
        if (!current.organization && req.organization) {
          current.organization = req.organization;
        }
        if (!current.reporter && req.reporter) {
          current.reporter = req.reporter;
        }
      }
    }
  }

  if (unavailableCount === impactItems.length) {
    return {
      status: 'unavailable',
      launchId: normalizedLaunchId,
      groups: [],
      requests: [],
      message:
        firstUnavailableMessage ||
        'Jira Service Management is unavailable on this site.',
    };
  }

  const sortedEntries = [...mergedByKey.values()].sort((a, b) =>
    a.requestKey.localeCompare(b.requestKey)
  );

  const savedRequests = [];
  for (const entry of sortedEntries) {
    const sourceIssueKeys = [...entry.sourceIssueKeys].sort();
    const existing = existingByKey.get(entry.requestKey);
    const preserveApproved = existing?.replyStatus === 'approved';

    const replyDraft = preserveApproved
      ? existing.replyDraft
      : buildFixedReplyDraft({
          launchName: launch.name || launch.launchId,
          releaseDate: launch.releaseDate,
          requestKey: entry.requestKey,
          organization: entry.organization,
          sourceIssueKeys,
        });

    const replyStatus = preserveApproved ? 'approved' : 'draft';

    const saved = await upsertAffectedRequest(
      {
        launchId: normalizedLaunchId,
        requestKey: entry.requestKey,
        organization: entry.organization,
        reporter: entry.reporter,
        sourceIssueKeys,
        replyDraft,
        replyStatus,
      },
      kvsImpl
    );
    savedRequests.push(saved);
  }

  return {
    status: 'ok',
    launchId: normalizedLaunchId,
    groups: groupRequestsByOrganization(savedRequests),
    requests: savedRequests,
  };
}

/**
 * Approve or unapprove a customer reply draft for an AffectedRequest.
 *
 * @param {object} [input]
 * @param {string} [input.launchId]
 * @param {string} [input.requestKey]
 * @param {boolean} [input.approved]
 * @param {{ get: (key: string) => Promise<any>, set: (key: string, value: any) => Promise<void> }} [kvsImpl]
 * @returns {Promise<object>}
 */
export async function approveCustomerReply(
  { launchId, requestKey, approved = true } = {},
  kvsImpl
) {
  const normalizedLaunchId = requireNonEmptyString(launchId, 'launchId');
  const normalizedRequestKey = requireNonEmptyString(requestKey, 'requestKey');
  if (typeof approved !== 'boolean') {
    throw new Error('approved must be a boolean');
  }

  const existing = (await listAffectedRequests(normalizedLaunchId, kvsImpl)).find(
    (req) => req.requestKey === normalizedRequestKey
  );
  if (!existing) {
    throw new Error(
      `AffectedRequest not found: ${normalizedLaunchId}:${normalizedRequestKey}`
    );
  }

  return upsertAffectedRequest(
    {
      launchId: normalizedLaunchId,
      requestKey: normalizedRequestKey,
      replyStatus: approved ? 'approved' : 'draft',
    },
    kvsImpl
  );
}
