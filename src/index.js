import Resolver from '@forge/resolver';
import { handleVersionEvent } from './triggers/version.js';
import { handleGetLaunchStatus } from './rovo/actions.js';

const resolver = new Resolver();

resolver.define('getStatus', async () => {
  return handleGetLaunchStatus();
});

export const resolverHandler = resolver.getDefinitions();

export async function versionTrigger(event, context) {
  return handleVersionEvent(event, context);
}

export async function getLaunchStatus(payload) {
  return handleGetLaunchStatus(payload);
}
