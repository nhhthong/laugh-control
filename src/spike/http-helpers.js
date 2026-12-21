/**
 * Safely read text or JSON body from a Forge fetch response.
 *
 * @param {any} response
 * @returns {Promise<string>}
 */
export async function readResponseBody(response) {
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

/**
 * Extract the Jira project key from a version lifecycle event payload.
 *
 * @param {Record<string, any>} event
 * @returns {string | null}
 */
export function extractProjectKey(event) {
  return (
    event?.version?.projectKey ??
    event?.project?.key ??
    event?.projectKey ??
    null
  );
}

export function getHttpStatus(response) {
  return typeof response?.status === 'number' ? response.status : null;
}

export function isOkResponse(response, httpStatus) {
  return httpStatus === 200 || response?.ok === true;
}
