import { makeResolver } from '@forge/resolver';
import { storage } from '@forge/api';
import { handleVersionEvent } from './triggers/version.js';
import { handleGetLaunchStatus } from './rovo/actions.js';
import { createGtmSpikeTask, getVersionSpikeLog } from './spike/jira-spike.js';
import { checkConfluenceAccess } from './spike/confluence-spike.js';
import { lookupLinkedJsmRequests } from './spike/jsm-spike.js';

export const resolverHandler = makeResolver({
  getStatus: async () => handleGetLaunchStatus(),
  runGtmSpike: async ({ payload }) => createGtmSpikeTask(payload ?? {}),
  getVersionSpikeLog: async () => getVersionSpikeLog(),
  runConfluenceSpike: async () => checkConfluenceAccess(),
  runJsmSpike: async ({ payload }) => lookupLinkedJsmRequests(payload ?? {}),
});

export async function versionTrigger(event, context) {
  return handleVersionEvent(event, context, { spikeStorage: storage });
}

export async function getLaunchStatus(payload) {
  return handleGetLaunchStatus(payload);
}
