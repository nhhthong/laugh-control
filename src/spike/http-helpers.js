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

/**
 * Sanitize an HTTP error body for display in UI banners.
 * Replaces raw HTML error pages (e.g. Jira sites without JSM) with a concise fallback.
 *
 * @param {string} bodyText
 * @param {string} fallback
 * @returns {string}
 */
export function sanitizeErrorMessage(bodyText, fallback) {
  const trimmed = typeof bodyText === 'string' ? bodyText.trim() : '';
  if (!trimmed) return fallback;
  if (/^\s*<!doctype\b|<html[\s>]|<head[\s>]|<body[\s>]/i.test(trimmed)) {
    return fallback;
  }
  if (trimmed.length > 240) {
    return `${trimmed.slice(0, 237)}...`;
  }
  return trimmed;
}
