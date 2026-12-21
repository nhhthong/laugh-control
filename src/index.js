import { makeResolver } from '@forge/resolver';
import { kvs } from '@forge/kvs';
import { handleVersionEvent } from './triggers/version.js';
import {
  handleCreateMissingGtmTasks,
  handleGetLaunchStatus,
  handleListMissingReadiness,
  handleSaveAssetDraft,
} from './rovo/actions.js';
import { getSettings, saveSettings } from './storage/settings.js';
import {
  listAffectedRequests,
  listAssets,
  listImpactItems,
  listLaunches,
  listPulseSnapshots,
} from './storage/entities.js';
import { requireNonEmptyString } from './storage/validation.js';
import { computeTMinusDays, scanWatchedProjects } from './radar/scanner.js';
import { scanLaunchImpact, setImpactOverride } from './radar/impact.js';
import { getLaunchReadiness } from './readiness/score.js';
import { getReadinessBoard } from './readiness/board.js';
import { getIssueLaunchContext } from './readiness/issue-context.js';
import { createMissingGtmTasks, syncGtmTaskStatuses } from './readiness/tasks.js';
import {
  approveAsset,
  generateLaunchAssets,
  updateAssetContent,
} from './assets/generator.js';
import { exportLaunchAssetsMarkdown } from './assets/export.js';
import {
  approveCustomerReply,
  groupRequestsByOrganization,
  scanAffectedCustomers,
} from './jsm/affected-customers.js';
import {
  computePostLaunchPulse,
  runDailyPulseScan,
  sortPulseSnapshots,
} from './jsm/pulse.js';
import { resetDemoData, seedDemoData } from './demo/seeder.js';
import { createGtmSpikeTask, getVersionSpikeLog } from './spike/jira-spike.js';
import { checkConfluenceAccess } from './spike/confluence-spike.js';
import { lookupLinkedJsmRequests } from './spike/jsm-spike.js';

export const resolverHandler = makeResolver({
  getStatus: async () => handleGetLaunchStatus(),
  getSettings: async () => getSettings(),
  saveSettings: async ({ payload }) => saveSettings(payload ?? {}),
  checkNow: async () => scanWatchedProjects(),
  listLaunches: async () => {
    const launches = await listLaunches();
    return launches.map((launch) => ({
      ...launch,
      tMinusDays: computeTMinusDays(launch.releaseDate),
    }));
  },
  scanLaunchImpact: async ({ payload }) => scanLaunchImpact(payload ?? {}),
  listLaunchImpact: async ({ payload }) => listImpactItems(payload?.launchId),
  setImpactOverride: async ({ payload }) => setImpactOverride(payload ?? {}),
  getLaunchReadiness: async ({ payload }) => {
    const launchId = requireNonEmptyString(payload?.launchId, 'launchId');
    return getLaunchReadiness(launchId);
  },
  getReadinessBoard: async () => getReadinessBoard(),
  getIssueLaunchContext: async ({ payload, context }) => {
    const issueKey = payload?.issueKey ?? context?.extension?.issue?.key;
    return getIssueLaunchContext(issueKey);
  },
  createGtmTasks: async ({ payload }) => {
    const launchId = requireNonEmptyString(payload?.launchId, 'launchId');
    return createMissingGtmTasks({ launchId });
  },
  syncGtmTasks: async ({ payload }) => {
    const launchId = requireNonEmptyString(payload?.launchId, 'launchId');
    return syncGtmTaskStatuses({ launchId });
  },
  generateLaunchAssets: async ({ payload }) => {
    const launchId = requireNonEmptyString(payload?.launchId, 'launchId');
    return generateLaunchAssets({
      launchId,
      issueDetails: payload?.issueDetails,
      force: payload?.force,
    });
  },
  listLaunchAssets: async ({ payload }) => {
    const launchId = requireNonEmptyString(payload?.launchId, 'launchId');
    return listAssets(launchId);
  },
  updateAsset: async ({ payload }) =>
    updateAssetContent({
      launchId: payload?.launchId,
      type: payload?.type,
      content: payload?.content,
      status: payload?.status,
    }),
  approveAsset: async ({ payload }) =>
    approveAsset({
      launchId: payload?.launchId,
      type: payload?.type,
      approved: payload?.approved,
    }),
  exportLaunchAssets: async ({ payload }) => {
    const launchId = requireNonEmptyString(payload?.launchId, 'launchId');
    return exportLaunchAssetsMarkdown(launchId);
  },
  scanAffectedCustomers: async ({ payload }) => {
    const launchId = requireNonEmptyString(payload?.launchId, 'launchId');
    return scanAffectedCustomers({ launchId });
  },
  listAffectedCustomers: async ({ payload }) => {
    const launchId = requireNonEmptyString(payload?.launchId, 'launchId');
    const requests = await listAffectedRequests(launchId);
    return {
      launchId,
      groups: groupRequestsByOrganization(requests),
      requests,
    };
  },
  approveCustomerReply: async ({ payload }) =>
    approveCustomerReply({
      launchId: payload?.launchId,
      requestKey: payload?.requestKey,
      approved: payload?.approved,
    }),
  getLaunchPulse: async ({ payload }) => {
    const launchId = requireNonEmptyString(payload?.launchId, 'launchId');
    const stored = await listPulseSnapshots(launchId);
    const { snapshots, latest } = sortPulseSnapshots(stored);
    return {
      launchId,
      latest,
      snapshots,
    };
  },
  refreshLaunchPulse: async ({ payload }) => {
    const launchId = requireNonEmptyString(payload?.launchId, 'launchId');
    return computePostLaunchPulse({ launchId });
  },
  seedDemoData: async ({ payload }) =>
    seedDemoData({
      projectKey: payload?.projectKey,
      gtmProjectKey: payload?.gtmProjectKey,
    }),
  resetDemoData: async ({ payload }) =>
    resetDemoData({
      projectKey: payload?.projectKey,
    }),
  runGtmSpike: async ({ payload }) => createGtmSpikeTask(payload ?? {}),
  getVersionSpikeLog: async () => getVersionSpikeLog(),
  runConfluenceSpike: async () => checkConfluenceAccess(),
  runJsmSpike: async ({ payload }) => lookupLinkedJsmRequests(payload ?? {}),
});

export async function versionTrigger(event, context) {
  const settings = await getSettings();
  return handleVersionEvent(event, context, {
    watchedProjects: settings.watchedProjects,
    spikeStorage: kvs,
    scanOnMatch: () => scanWatchedProjects(),
  });
}

export async function dailyScan() {
  const scanResult = await scanWatchedProjects();
  const pulseResults = await runDailyPulseScan();
  return {
    ...scanResult,
    pulseResults,
  };
}

export async function getLaunchStatus(payload) {
  return handleGetLaunchStatus(payload);
}

export async function listMissingReadiness(payload) {
  return handleListMissingReadiness(payload);
}

export async function createMissingGtmTasksAction(payload) {
  return handleCreateMissingGtmTasks(payload);
}

export async function saveAssetDraft(payload) {
  return handleSaveAssetDraft(payload);
}
