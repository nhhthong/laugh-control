import { asApp, route } from '@forge/api';

/**
 * Look up Jira Service Management (JSM) customer requests linked to a Jira issue
 * and normalize customer/organization fields.
 *
 * Degrades gracefully with `{ status: 'unavailable', requests: [], message }` when
 * JSM is not installed on the site, lacks permissions (403/404), or throws (R0.7).
 *
 * @param {object} [options]
 * @param {string} [options.issueKey]
 * @param {(path: any, init?: any) => Promise<any>} [options.requestJira]
 * @returns {Promise<{ status: 'ok' | 'unavailable', requests: Array<{ requestKey: string, organization: string | null, reporter: string | null }>, message?: string }>}
 */
export async function lookupLinkedJsmRequests({ issueKey, requestJira } = {}) {
  if (!issueKey || typeof issueKey !== 'string') {
    return {
      status: 'unavailable',
      requests: [],
      message: 'issueKey is required.',
    };
  }

  const client = requestJira ?? ((path, init) => asApp().requestJira(path, init));

  try {
    const issueRes = await client(route`/rest/api/3/issue/${issueKey}?fields=issuelinks`);
    const issueStatus = getHttpStatus(issueRes);

    if (!isOkResponse(issueRes, issueStatus)) {
      const bodyText = await readResponseBody(issueRes);
      return {
        status: 'unavailable',
        requests: [],
        message: bodyText || `Jira issue lookup failed (HTTP ${issueStatus ?? 'unknown'}).`,
      };
    }

    const issueData = typeof issueRes.json === 'function' ? await issueRes.json() : {};
    const linkedKeys = extractLinkedIssueKeys(issueData?.fields?.issuelinks, issueKey);

    if (linkedKeys.length === 0) {
      return { status: 'ok', requests: [] };
    }

    const requests = [];
    let unavailableReason = null;

    for (const linkedKey of linkedKeys) {
      const jsmResult = await fetchJsmRequest(client, linkedKey);
      if (jsmResult.ok) {
        requests.push(jsmResult.request);
      } else if (!unavailableReason) {
        unavailableReason = jsmResult.message;
      }
    }

    if (requests.length === 0 && unavailableReason) {
      return {
        status: 'unavailable',
        requests: [],
        message: unavailableReason,
      };
    }

    return {
      status: 'ok',
      requests,
    };
  } catch (err) {
    return {
      status: 'unavailable',
      requests: [],
      message: err?.message || 'JSM unavailable.',
    };
  }
}

async function fetchJsmRequest(client, linkedKey) {
  try {
    const res = await client(route`/rest/servicedeskapi/request/${linkedKey}`);
    const httpStatus = getHttpStatus(res);

    if (!isOkResponse(res, httpStatus)) {
      const bodyText = await readResponseBody(res);
      return {
        ok: false,
        message:
          bodyText ||
          (httpStatus === 403 || httpStatus === 404
            ? `JSM unavailable (HTTP ${httpStatus}).`
            : `JSM request lookup failed (HTTP ${httpStatus ?? 'unknown'}).`),
      };
    }

    const data = typeof res.json === 'function' ? await res.json() : {};
    return {
      ok: true,
      request: normalizeJsmRequest(data, linkedKey),
    };
  } catch (err) {
    return {
      ok: false,
      message: err?.message || 'JSM unavailable.',
    };
  }
}

function extractLinkedIssueKeys(issuelinks, sourceKey) {
  if (!Array.isArray(issuelinks)) return [];
  const seen = new Set();
  for (const link of issuelinks) {
    const key = link?.outwardIssue?.key ?? link?.inwardIssue?.key;
    if (typeof key === 'string' && key && key !== sourceKey) {
      seen.add(key);
    }
  }
  return [...seen];
}

function normalizeJsmRequest(data, fallbackKey) {
  return {
    requestKey: data?.issueKey ?? data?.key ?? fallbackKey,
    organization: extractOrganization(data),
    reporter: extractReporter(data),
  };
}

function extractOrganization(data) {
  const candidates = [
    data?.organization,
    data?.organizations,
    data?.fields?.organizations,
    findRequestFieldValue(data?.requestFieldValues, 'organizations'),
  ];

  for (const candidate of candidates) {
    const normalized = normalizeOrgValue(candidate);
    if (normalized) return normalized;
  }
  return null;
}

function findRequestFieldValue(requestFieldValues, targetFieldId) {
  if (!Array.isArray(requestFieldValues)) return null;
  const match = requestFieldValues.find(
    (field) =>
      field?.fieldId === targetFieldId ||
      /organization/i.test(field?.label ?? '')
  );
  return match?.value ?? null;
}

function normalizeOrgValue(value) {
  if (!value) return null;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed || null;
  }
  if (Array.isArray(value)) {
    const names = value
      .map((item) => normalizeOrgValue(item))
      .filter(Boolean);
    return names.length > 0 ? [...new Set(names)].join(', ') : null;
  }
  if (typeof value === 'object' && typeof value.name === 'string') {
    const trimmed = value.name.trim();
    return trimmed || null;
  }
  return null;
}

function extractReporter(data) {
  const reporter = data?.reporter ?? data?.fields?.reporter ?? null;
  if (!reporter) return null;
  if (typeof reporter === 'string') {
    const trimmed = reporter.trim();
    return trimmed || null;
  }
  return (
    reporter.displayName ??
    reporter.name ??
    reporter.emailAddress ??
    null
  );
}

function getHttpStatus(response) {
  return typeof response?.status === 'number' ? response.status : null;
}

function isOkResponse(response, httpStatus) {
  return httpStatus === 200 || response?.ok === true;
}

async function readResponseBody(response) {
  if (!response) return '';
  try {
    if (typeof response.text === 'function') {
      return (await response.text()) ?? '';
    }
    if (typeof response.json === 'function') {
      const data = await response.json();
      return data ? JSON.stringify(data) : '';
    }
  } catch {
    return '';
  }
  return '';
}
