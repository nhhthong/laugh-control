import Resolver from '@forge/resolver';
import { storage } from '@forge/api';
import { handleVersionEvent } from './triggers/version.js';
import { handleGetLaunchStatus } from './rovo/actions.js';
import { createGtmSpikeTask, getVersionSpikeLog } from './spike/jira-spike.js';
import { checkConfluenceAccess } from './spike/confluence-spike.js';
import { lookupLinkedJsmRequests } from './spike/jsm-spike.js';

const resolver = new Resolver();

resolver.define('getStatus', async () => {
  return handleGetLaunchStatus();
});

resolver.define('runGtmSpike', async ({ payload }) => {
  return createGtmSpikeTask(payload ?? {});
});

resolver.define('getVersionSpikeLog', async () => {
  return getVersionSpikeLog();
});

resolver.define('runConfluenceSpike', async () => {
  return checkConfluenceAccess();
});

resolver.define('runJsmSpike', async ({ payload }) => {
  return lookupLinkedJsmRequests(payload ?? {});
});

export const resolverHandler = resolver.getDefinitions();

export async function versionTrigger(event, context) {
  return handleVersionEvent(event, context, { spikeStorage: storage });
}

export async function getLaunchStatus(payload) {
  return handleGetLaunchStatus(payload);
}
