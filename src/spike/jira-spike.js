import { asApp, route, storage } from '@forge/api';

export const VERSION_SPIKE_LOG_KEY = 'spike:version-events';
const MAX_SPIKE_EVENTS = 50;

/**
 * Create a test Task issue in the GTM business project using app permissions.
 *
 * @param {object} [options]
 * @param {string} [options.projectKey='GTM']
 * @param {string} [options.summary]
 * @param {string} [options.description]
 * @param {(path: any, init: any) => Promise<any>} [options.requestJira]
 * @returns {Promise<{ ok: boolean, issueKey: string | null, status: number, error?: string }>}
 */
export async function createGtmSpikeTask({
  projectKey = 'GTM',
  summary,
  description,
  requestJira,
} = {}) {
  const client = requestJira ?? ((path, init) => asApp().requestJira(path, init));
  const payload = {
    fields: {
      project: { key: projectKey },
      summary: summary ?? `Launch Control E0 Spike Task (${new Date().toISOString()})`,
      issuetype: { name: 'Task' },
      description: {
        type: 'doc',
        version: 1,
        content: [
          {
            type: 'paragraph',
            content: [
              {
                type: 'text',
                text:
                  description ??
                  'E0 spike verification task created by Launch Control app permissions.',
              },
            ],
          },
        ],
      },
    },
  };

  try {
    const response = await client(route`/rest/api/3/issue`, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!response?.ok) {
      let errorText = `HTTP ${response?.status ?? 0}`;
      if (typeof response?.text === 'function') {
        const bodyText = await response.text();
        if (bodyText) {
          errorText = bodyText;
        }
      }
      return {
        ok: false,
        issueKey: null,
        status: response?.status ?? 0,
        error: errorText,
      };
    }

    const data = await response.json();
    return {
      ok: true,
      issueKey: data?.key ?? null,
      status: response.status,
    };
  } catch (err) {
    return {
      ok: false,
      issueKey: null,
      status: err?.status ?? 0,
      error: err?.message ?? String(err),
    };
  }
}

/**
 * Record an incoming Jira version trigger payload for E0 spike verification.
 *
 * @param {Record<string, any>} event
 * @param {{ get: (key: string) => Promise<any>, set: (key: string, value: any) => Promise<void> }} [storageImpl]
 */
export async function recordVersionSpikeEvent(event, storageImpl = storage) {
  const entry = {
    eventType: event?.eventType ?? null,
    versionId: event?.version?.id ?? event?.versionId ?? null,
    versionName: event?.version?.name ?? event?.versionName ?? null,
    projectKey:
      event?.version?.projectKey ??
      event?.project?.key ??
      event?.projectKey ??
      null,
    selfGenerated: event?.selfGenerated === true,
    receivedAt: new Date().toISOString(),
  };

  const existing = await storageImpl.get(VERSION_SPIKE_LOG_KEY);
  const log = Array.isArray(existing) ? existing : [];
  const updated = [...log, entry].slice(-MAX_SPIKE_EVENTS);
  await storageImpl.set(VERSION_SPIKE_LOG_KEY, updated);

  return entry;
}

/**
 * Retrieve recorded version trigger spike events from storage.
 *
 * @param {{ get: (key: string) => Promise<any> }} [storageImpl]
 * @returns {Promise<Array<Record<string, any>>>}
 */
export async function getVersionSpikeLog(storageImpl = storage) {
  const entries = await storageImpl.get(VERSION_SPIKE_LOG_KEY);
  return Array.isArray(entries) ? entries : [];
}
