import { recordVersionSpikeEvent } from '../spike/jira-spike.js';
import { extractProjectKey } from '../spike/http-helpers.js';

export { extractProjectKey };

/**
 * Handle Jira version lifecycle triggers (created, updated, released).
 * Ignores self-generated events and events for projects outside watchedProjects.
 *
 * @param {Record<string, any>} event
 * @param {Record<string, any>} [context]
 * @param {{ watchedProjects?: string[], spikeStorage?: { get: (key: string) => Promise<any>, set: (key: string, value: any) => Promise<void> }, scanOnMatch?: (info: { event: Record<string, any>, context: Record<string, any>, projectKey: string }) => Promise<any> }} [options]
 */
export async function handleVersionEvent(event, context = {}, options = {}) {
  const eventType = event?.eventType ?? null;

  if (options.spikeStorage) {
    await recordVersionSpikeEvent(event, options.spikeStorage);
  }

  if (event?.selfGenerated === true) {
    return {
      ignored: true,
      reason: 'selfGenerated',
      eventType,
    };
  }

  const projectKey = extractProjectKey(event);
  const watchedProjects = Array.isArray(options.watchedProjects)
    ? options.watchedProjects
    : [];

  if (!projectKey || !watchedProjects.includes(projectKey)) {
    return {
      ignored: true,
      reason: 'unwatchedProject',
      eventType,
      projectKey,
    };
  }

  let scanResult = null;
  if (typeof options.scanOnMatch === 'function') {
    scanResult = await options.scanOnMatch({ event, context, projectKey });
  }

  return {
    ignored: false,
    processed: true,
    eventType,
    projectKey,
    versionId: event?.version?.id ?? null,
    versionName: event?.version?.name ?? null,
    cloudId: context?.cloudId ?? null,
    ...(scanResult !== null ? { scanResult } : {}),
  };
}
