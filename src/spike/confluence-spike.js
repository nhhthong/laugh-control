import api, { route } from '@forge/api';

const CONFLUENCE_SPACES_ROUTE = route`/wiki/api/v2/spaces?limit=1`;

/**
 * Spike check for Confluence Cloud access from a Jira Forge app (`asApp()`).
 * Tests whether calling Confluence hits 401 `scope does not match` or succeeds,
 * returning structured diagnostics so O-2 can be decided after deploy.
 *
 * @param {{ requestConfluence?: (url: any) => Promise<{ status?: number, ok?: boolean, text?: () => Promise<string>, json?: () => Promise<any> }> }} [deps]
 * @returns {Promise<{ status: 'ok' | 'scope_mismatch_401' | 'unavailable', httpStatus: number | null, message: string }>}
 */
export async function checkConfluenceAccess(deps = {}) {
  try {
    const requestConfluence =
      deps?.requestConfluence ?? ((url) => api.asApp().requestConfluence(url));

    const response = await requestConfluence(CONFLUENCE_SPACES_ROUTE);
    const httpStatus = typeof response?.status === 'number' ? response.status : null;

    if (httpStatus === 200 || response?.ok) {
      return {
        status: 'ok',
        httpStatus: httpStatus ?? 200,
        message: 'Confluence access succeeded.',
      };
    }

    const bodyText = await readResponseBody(response);

    if (httpStatus === 401) {
      return {
        status: 'scope_mismatch_401',
        httpStatus: 401,
        message: bodyText || 'Unauthorized (401): scope does not match.',
      };
    }

    return {
      status: 'unavailable',
      httpStatus,
      message: bodyText || `Confluence unavailable (HTTP ${httpStatus ?? 'unknown'}).`,
    };
  } catch (err) {
    const httpStatus =
      typeof err?.status === 'number'
        ? err.status
        : typeof err?.statusCode === 'number'
          ? err.statusCode
          : null;

    if (httpStatus === 401) {
      return {
        status: 'scope_mismatch_401',
        httpStatus: 401,
        message: err?.message || 'Unauthorized (401): scope does not match.',
      };
    }

    return {
      status: 'unavailable',
      httpStatus,
      message: err?.message || 'Confluence unavailable.',
    };
  }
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
