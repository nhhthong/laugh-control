import React, { useEffect, useState } from 'react';
import ForgeReconciler, {
  Box,
  Button,
  ButtonGroup,
  CodeBlock,
  DynamicTable,
  Heading,
  Inline,
  Label,
  Lozenge,
  ProgressBar,
  SectionMessage,
  Spinner,
  Stack,
  Tab,
  TabList,
  TabPanel,
  Tabs,
  Tag,
  TagGroup,
  Text,
  TextArea,
  Textfield,
  xcss,
} from '@forge/react';
import { invoke } from '@forge/bridge';
import { getAssetRoleTitle } from '../assets/roles.js';

const cardStyle = xcss({
  backgroundColor: 'elevation.surface.raised',
  borderColor: 'color.border',
  borderStyle: 'solid',
  borderWidth: 'border.width',
  borderRadius: 'radius.large',
  padding: 'space.250',
});

const subCardStyle = xcss({
  backgroundColor: 'elevation.surface.sunken',
  borderColor: 'color.border',
  borderStyle: 'solid',
  borderWidth: 'border.width',
  borderRadius: 'radius.small',
  padding: 'space.150',
});

const kpiCardStyle = xcss({
  backgroundColor: 'elevation.surface.raised',
  borderColor: 'color.border',
  borderStyle: 'solid',
  borderWidth: 'border.width',
  borderRadius: 'radius.large',
  padding: 'space.200',
  minWidth: '170px',
  flexGrow: '1',
});

const tabPanelBodyStyle = xcss({
  paddingBlockStart: 'space.250',
  width: '100%',
});

const headerBannerStyle = xcss({
  backgroundColor: 'elevation.surface.sunken',
  borderColor: 'color.border',
  borderStyle: 'solid',
  borderWidth: 'border.width',
  borderRadius: 'radius.medium',
  paddingBlock: 'space.150',
  paddingInline: 'space.200',
});

function capitalizeLabel(value) {
  if (!value || typeof value !== 'string') return '';
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function taskStatusToLozenge(status) {
  if (status === 'done') return 'success';
  if (status === 'in-progress') return 'inprogress';
  return 'default';
}

function formatRadarSummary(radarStatus) {
  if (!radarStatus) return '';
  const projects = Array.isArray(radarStatus.scannedProjects)
    ? radarStatus.scannedProjects.join(', ')
    : '';
  const launchCount = Array.isArray(radarStatus.launches)
    ? radarStatus.launches.length
    : 0;
  const errCount = Array.isArray(radarStatus.errors)
    ? radarStatus.errors.length
    : 0;
  return `Scanned ${projects || 'configured projects'}: ${launchCount} launch${launchCount === 1 ? '' : 'es'} tracked (${errCount} error${errCount === 1 ? '' : 's'}).`;
}

function formatReadinessActionSummary(readinessStatus) {
  if (!readinessStatus) return '';
  if (Array.isArray(readinessStatus.created)) {
    const created = readinessStatus.created.length;
    const skipped = Array.isArray(readinessStatus.skipped)
      ? readinessStatus.skipped.length
      : 0;
    const errors = Array.isArray(readinessStatus.errors)
      ? readinessStatus.errors.length
      : 0;
    return `GTM tasks processed: ${created} created, ${skipped} already existed, ${errors} errors.`;
  }
  if (Array.isArray(readinessStatus.updated)) {
    const updated = readinessStatus.updated.length;
    const errors = Array.isArray(readinessStatus.errors)
      ? readinessStatus.errors.length
      : 0;
    return `GTM statuses synced from Jira: ${updated} status update${updated === 1 ? '' : 's'} applied (${errors} errors).`;
  }
  return 'Readiness action completed.';
}

export const SETTINGS_RESOLVERS = {
  getSettings: 'getSettings',
  saveSettings: 'saveSettings',
};

export const RADAR_RESOLVERS = {
  checkNow: 'checkNow',
  listLaunches: 'listLaunches',
};

export const IMPACT_RESOLVERS = {
  scanLaunchImpact: 'scanLaunchImpact',
  listLaunchImpact: 'listLaunchImpact',
  setImpactOverride: 'setImpactOverride',
};

export const READINESS_RESOLVERS = {
  getLaunchReadiness: 'getLaunchReadiness',
  createGtmTasks: 'createGtmTasks',
  syncGtmTasks: 'syncGtmTasks',
};

export const BOARD_RESOLVERS = {
  getReadinessBoard: 'getReadinessBoard',
};

export const ASSET_RESOLVERS = {
  generateLaunchAssets: 'generateLaunchAssets',
  listLaunchAssets: 'listLaunchAssets',
  updateAsset: 'updateAsset',
  approveAsset: 'approveAsset',
  exportLaunchAssets: 'exportLaunchAssets',
};

export const DEMO_RESOLVERS = {
  seedDemoData: 'seedDemoData',
  resetDemoData: 'resetDemoData',
};

export const JSM_RESOLVERS = {
  scanAffectedCustomers: 'scanAffectedCustomers',
  listAffectedCustomers: 'listAffectedCustomers',
  approveCustomerReply: 'approveCustomerReply',
  getLaunchPulse: 'getLaunchPulse',
  refreshLaunchPulse: 'refreshLaunchPulse',
};

const COLOR_TO_LOZENGE = {
  green: 'success',
  yellow: 'moved',
  red: 'removed',
};

export function colorToLozengeAppearance(color) {
  return COLOR_TO_LOZENGE[color] ?? 'default';
}

function formatTMinus(tMinusDays) {
  if (typeof tMinusDays !== 'number' || !Number.isFinite(tMinusDays)) {
    return 'N/A';
  }
  if (tMinusDays >= 0) {
    return `T-${tMinusDays}d`;
  }
  return `T+${Math.abs(tMinusDays)}d`;
}

function formatDemoResultSummary(demoResult) {
  if (!demoResult) {
    return '';
  }
  if (demoResult.action === 'seed') {
    const projectKey = demoResult.data?.projectKey ?? '';
    const launchCount = demoResult.data?.launchIds?.length ?? 0;
    const createdCount = demoResult.data?.createdIssues?.length ?? 0;
    const skippedCount = demoResult.data?.skippedIssues?.length ?? 0;
    return `Seeded project ${projectKey} (${launchCount} launches, ${createdCount} created issues, ${skippedCount} existing).`;
  }
  const deletedIssues = demoResult.data?.deletedIssues?.length ?? 0;
  const deletedVersions = demoResult.data?.deletedVersions?.length ?? 0;
  const removedLaunches = demoResult.data?.removedLaunches?.length ?? 0;
  return `Removed ${deletedIssues} demo issues, ${deletedVersions} versions, and ${removedLaunches} launches.`;
}

function App() {
  const [selectedTab, setSelectedTab] = useState(0);

  const [watchedProjectsInput, setWatchedProjectsInput] = useState('');
  const [gtmProjectKey, setGtmProjectKey] = useState('GTM');
  const [departmentsInput, setDepartmentsInput] = useState(
    'support, sales, marketing, docs, legal'
  );
  const [lookaheadDays, setLookaheadDays] = useState('14');
  const [redDays, setRedDays] = useState('3');
  const [yellowDays, setYellowDays] = useState('7');
  const [settingsBusy, setSettingsBusy] = useState(false);
  const [settingsError, setSettingsError] = useState(null);
  const [settingsSaved, setSettingsSaved] = useState(false);

  const [board, setBoard] = useState({ departments: [], launches: [] });
  const [boardLoading, setBoardLoading] = useState(true);
  const [boardError, setBoardError] = useState(null);
  const [radarBusy, setRadarBusy] = useState(false);
  const [radarStatus, setRadarStatus] = useState(null);

  const [selectedLaunchId, setSelectedLaunchId] = useState(null);
  const [impactItems, setImpactItems] = useState([]);
  const [impactBusy, setImpactBusy] = useState(false);
  const [impactError, setImpactError] = useState(null);

  const [readiness, setReadiness] = useState(null);
  const [readinessBusy, setReadinessBusy] = useState(false);
  const [readinessError, setReadinessError] = useState(null);
  const [readinessStatus, setReadinessStatus] = useState(null);

  const [assets, setAssets] = useState([]);
  const [assetsBusy, setAssetsBusy] = useState(false);
  const [assetsError, setAssetsError] = useState(null);
  const [editingAssetType, setEditingAssetType] = useState(null);
  const [assetDraftContent, setAssetDraftContent] = useState('');
  const [expandedAssets, setExpandedAssets] = useState({});
  const [exportedMarkdown, setExportedMarkdown] = useState(null);

  const [customerGroups, setCustomerGroups] = useState([]);
  const [customersBusy, setCustomersBusy] = useState(false);
  const [customersError, setCustomersError] = useState(null);
  const [customersUnavailable, setCustomersUnavailable] = useState(null);

  const [pulseData, setPulseData] = useState(null);
  const [pulseBusy, setPulseBusy] = useState(false);
  const [pulseError, setPulseError] = useState(null);
  const [pulseUnavailable, setPulseUnavailable] = useState(null);

  const [demoBusy, setDemoBusy] = useState(false);
  const [demoError, setDemoError] = useState(null);
  const [demoResult, setDemoResult] = useState(null);

  async function refreshBoard(isActive = () => true) {
    setBoardLoading(true);
    setBoardError(null);
    try {
      const data = await invoke(BOARD_RESOLVERS.getReadinessBoard);
      if (isActive()) {
        setBoard({
          departments: Array.isArray(data?.departments) ? data.departments : [],
          launches: Array.isArray(data?.launches) ? data.launches : [],
        });
      }
    } catch (err) {
      if (isActive()) {
        setBoardError(err?.message || String(err));
      }
    } finally {
      if (isActive()) {
        setBoardLoading(false);
      }
    }
  }

  async function refreshSettings(isActive = () => true) {
    setSettingsBusy(true);
    setSettingsError(null);
    try {
      const settings = await invoke(SETTINGS_RESOLVERS.getSettings);
      if (!isActive() || !settings) {
        return;
      }
      setWatchedProjectsInput(
        Array.isArray(settings.watchedProjects)
          ? settings.watchedProjects.join(', ')
          : ''
      );
      setGtmProjectKey(settings.gtmProjectKey ?? 'GTM');
      setDepartmentsInput(
        Array.isArray(settings.departments)
          ? settings.departments.join(', ')
          : 'support, sales, marketing, docs, legal'
      );
      setLookaheadDays(String(settings.lookaheadDays ?? 14));
      setRedDays(String(settings.thresholds?.redDays ?? 3));
      setYellowDays(String(settings.thresholds?.yellowDays ?? 7));
    } catch (err) {
      if (isActive()) {
        setSettingsError(err?.message || String(err));
      }
    } finally {
      if (isActive()) {
        setSettingsBusy(false);
      }
    }
  }

  useEffect(() => {
    let active = true;
    refreshSettings(() => active);
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    refreshBoard(() => active);
    return () => {
      active = false;
    };
  }, []);

  async function handleCheckNow() {
    setRadarBusy(true);
    setBoardError(null);
    setRadarStatus(null);
    try {
      const scanResult = await invoke(RADAR_RESOLVERS.checkNow);
      setRadarStatus(scanResult);
      await refreshBoard();
    } catch (err) {
      setBoardError(err?.message || String(err));
    } finally {
      setRadarBusy(false);
    }
  }

  async function loadLaunchDetail(launchId) {
    setSelectedLaunchId(launchId);
    setSelectedTab(1);
    setImpactBusy(true);
    setReadinessBusy(true);
    setAssetsBusy(true);
    setCustomersBusy(true);
    setPulseBusy(true);
    setImpactError(null);
    setReadinessError(null);
    setReadinessStatus(null);
    setAssetsError(null);
    setCustomersError(null);
    setCustomersUnavailable(null);
    setPulseError(null);
    setPulseUnavailable(null);
    setEditingAssetType(null);
    setAssetDraftContent('');
    setExpandedAssets({});
    setExportedMarkdown(null);

    try {
      const [items, summary, launchAssets, affectedCustomers, launchPulse] =
        await Promise.all([
          invoke(IMPACT_RESOLVERS.listLaunchImpact, { launchId }),
          invoke(READINESS_RESOLVERS.getLaunchReadiness, { launchId }),
          invoke(ASSET_RESOLVERS.listLaunchAssets, { launchId }),
          invoke(JSM_RESOLVERS.listAffectedCustomers, { launchId }),
          invoke(JSM_RESOLVERS.getLaunchPulse, { launchId }),
        ]);
      setImpactItems(Array.isArray(items) ? items : []);
      setReadiness(summary ?? null);
      setAssets(Array.isArray(launchAssets) ? launchAssets : []);
      setCustomerGroups(
        Array.isArray(affectedCustomers?.groups) ? affectedCustomers.groups : []
      );
      setPulseData(launchPulse ?? null);
    } catch (err) {
      const message = err?.message || String(err);
      setImpactError(message);
      setReadinessError(message);
      setAssetsError(message);
      setCustomersError(message);
      setPulseError(message);
    } finally {
      setImpactBusy(false);
      setReadinessBusy(false);
      setAssetsBusy(false);
      setCustomersBusy(false);
      setPulseBusy(false);
    }
  }

  async function handleScanImpact(launchId) {
    if (!launchId) {
      return;
    }
    setImpactBusy(true);
    setImpactError(null);
    try {
      const res = await invoke(IMPACT_RESOLVERS.scanLaunchImpact, { launchId });
      setImpactItems(Array.isArray(res?.items) ? res.items : []);
      const summary = await invoke(READINESS_RESOLVERS.getLaunchReadiness, {
        launchId,
      });
      setReadiness(summary ?? null);
      await refreshBoard();
    } catch (err) {
      setImpactError(err?.message || String(err));
    } finally {
      setImpactBusy(false);
    }
  }

  async function handleToggleCustomerFacing(item) {
    setImpactBusy(true);
    setImpactError(null);
    try {
      const updated = await invoke(IMPACT_RESOLVERS.setImpactOverride, {
        launchId: item.launchId,
        issueKey: item.issueKey,
        customerFacing: !item.customerFacing,
        departments: item.departments,
      });
      setImpactItems((prev) =>
        prev.map((existing) =>
          existing.issueKey === item.issueKey ? updated : existing
        )
      );
      const summary = await invoke(READINESS_RESOLVERS.getLaunchReadiness, {
        launchId: item.launchId,
      });
      setReadiness(summary ?? null);
      await refreshBoard();
    } catch (err) {
      setImpactError(err?.message || String(err));
    } finally {
      setImpactBusy(false);
    }
  }

  async function handleReadinessAction(resolverName, launchId) {
    if (!launchId) {
      return;
    }
    setReadinessBusy(true);
    setReadinessError(null);
    setReadinessStatus(null);
    try {
      const actionResult = await invoke(resolverName, { launchId });
      const summary = await invoke(READINESS_RESOLVERS.getLaunchReadiness, {
        launchId,
      });
      setReadiness(summary ?? null);
      setReadinessStatus(actionResult);
      await refreshBoard();
    } catch (err) {
      setReadinessError(err?.message || String(err));
    } finally {
      setReadinessBusy(false);
    }
  }

  async function handleGenerateAssets(launchId) {
    if (!launchId) {
      return;
    }
    setAssetsBusy(true);
    setAssetsError(null);
    setExportedMarkdown(null);
    try {
      const res = await invoke(ASSET_RESOLVERS.generateLaunchAssets, {
        launchId,
      });
      setAssets(Array.isArray(res?.assets) ? res.assets : []);
      setEditingAssetType(null);
      setAssetDraftContent('');
    } catch (err) {
      setAssetsError(err?.message || String(err));
    } finally {
      setAssetsBusy(false);
    }
  }

  async function handleToggleAssetApproval(asset) {
    setAssetsBusy(true);
    setAssetsError(null);
    try {
      const updated = await invoke(ASSET_RESOLVERS.approveAsset, {
        launchId: asset.launchId,
        type: asset.type,
        approved: asset.status !== 'approved',
      });
      setAssets((prev) =>
        prev.map((existing) =>
          existing.type === asset.type ? updated : existing
        )
      );
    } catch (err) {
      setAssetsError(err?.message || String(err));
    } finally {
      setAssetsBusy(false);
    }
  }

  function handleStartEditAsset(asset) {
    setEditingAssetType(asset.type);
    setAssetDraftContent(asset.content ?? '');
    setAssetsError(null);
  }

  function handleCancelEditAsset() {
    setEditingAssetType(null);
    setAssetDraftContent('');
  }

  async function handleSaveAsset(asset) {
    setAssetsBusy(true);
    setAssetsError(null);
    try {
      const updated = await invoke(ASSET_RESOLVERS.updateAsset, {
        launchId: asset.launchId,
        type: asset.type,
        content: assetDraftContent,
        status: asset.status,
      });
      setAssets((prev) =>
        prev.map((existing) =>
          existing.type === asset.type ? updated : existing
        )
      );
      setEditingAssetType(null);
      setAssetDraftContent('');
    } catch (err) {
      setAssetsError(err?.message || String(err));
    } finally {
      setAssetsBusy(false);
    }
  }

  async function handleExportMarkdown(launchId) {
    if (!launchId) {
      return;
    }
    setAssetsBusy(true);
    setAssetsError(null);
    try {
      const res = await invoke(ASSET_RESOLVERS.exportLaunchAssets, {
        launchId,
      });
      setExportedMarkdown(res?.markdown ?? '');
    } catch (err) {
      setAssetsError(err?.message || String(err));
    } finally {
      setAssetsBusy(false);
    }
  }

  async function handleScanAffectedCustomers(launchId) {
    if (!launchId) {
      return;
    }
    setCustomersBusy(true);
    setCustomersError(null);
    setCustomersUnavailable(null);
    try {
      const res = await invoke(JSM_RESOLVERS.scanAffectedCustomers, {
        launchId,
      });
      if (res?.status === 'unavailable') {
        setCustomersUnavailable(
          res.message || 'Jira Service Management is unavailable on this site.'
        );
        setCustomerGroups([]);
      } else {
        setCustomerGroups(Array.isArray(res?.groups) ? res.groups : []);
      }
    } catch (err) {
      setCustomersError(err?.message || String(err));
    } finally {
      setCustomersBusy(false);
    }
  }

  async function handleToggleCustomerReplyApproval(req) {
    setCustomersBusy(true);
    setCustomersError(null);
    try {
      const updated = await invoke(JSM_RESOLVERS.approveCustomerReply, {
        launchId: req.launchId,
        requestKey: req.requestKey,
        approved: req.replyStatus !== 'approved',
      });
      setCustomerGroups((prev) =>
        prev.map((group) => ({
          ...group,
          requests: group.requests.map((existing) =>
            existing.requestKey === req.requestKey ? updated : existing
          ),
        }))
      );
    } catch (err) {
      setCustomersError(err?.message || String(err));
    } finally {
      setCustomersBusy(false);
    }
  }

  async function handleRefreshPulse(launchId) {
    if (!launchId) {
      return;
    }
    setPulseBusy(true);
    setPulseError(null);
    setPulseUnavailable(null);
    try {
      const res = await invoke(JSM_RESOLVERS.refreshLaunchPulse, { launchId });
      if (res?.status === 'unavailable') {
        setPulseUnavailable(
          res.message || 'Jira Service Management is unavailable on this site.'
        );
        setPulseData(null);
      } else {
        setPulseData(res ?? null);
      }
    } catch (err) {
      setPulseError(err?.message || String(err));
    } finally {
      setPulseBusy(false);
    }
  }

  async function handleSaveSettings() {
    setSettingsBusy(true);
    setSettingsError(null);
    setSettingsSaved(false);
    try {
      const parseCsv = (raw) =>
        raw
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
      const saved = await invoke(SETTINGS_RESOLVERS.saveSettings, {
        watchedProjects: parseCsv(watchedProjectsInput),
        gtmProjectKey: gtmProjectKey.trim(),
        departments: parseCsv(departmentsInput),
        lookaheadDays: Number(lookaheadDays),
        thresholds: {
          redDays: Number(redDays),
          yellowDays: Number(yellowDays),
        },
      });
      setWatchedProjectsInput(saved.watchedProjects.join(', '));
      setGtmProjectKey(saved.gtmProjectKey);
      setDepartmentsInput(saved.departments.join(', '));
      setLookaheadDays(String(saved.lookaheadDays));
      setRedDays(String(saved.thresholds.redDays));
      setYellowDays(String(saved.thresholds.yellowDays));
      setSettingsSaved(true);
      await refreshBoard();
    } catch (err) {
      setSettingsError(err?.message || String(err));
    } finally {
      setSettingsBusy(false);
    }
  }

  async function handleSeedDemo() {
    setDemoBusy(true);
    setDemoError(null);
    setDemoResult(null);
    try {
      const data = await invoke(DEMO_RESOLVERS.seedDemoData);
      setDemoResult({ action: 'seed', data });
      await Promise.all([refreshBoard(), refreshSettings()]);
    } catch (err) {
      setDemoError(err?.message || String(err));
    } finally {
      setDemoBusy(false);
    }
  }

  async function handleResetDemo() {
    setDemoBusy(true);
    setDemoError(null);
    setDemoResult(null);
    try {
      const data = await invoke(DEMO_RESOLVERS.resetDemoData);
      setDemoResult({ action: 'reset', data });
      if (
        selectedLaunchId &&
        Array.isArray(data?.removedLaunches) &&
        data.removedLaunches.includes(selectedLaunchId)
      ) {
        setSelectedLaunchId(null);
      }
      await Promise.all([refreshBoard(), refreshSettings()]);
    } catch (err) {
      setDemoError(err?.message || String(err));
    } finally {
      setDemoBusy(false);
    }
  }

  const boardHead = {
    cells: [
      { key: 'launch', content: 'Launch' },
      { key: 'project', content: 'Project' },
      { key: 'tminus', content: 'T-minus' },
      { key: 'overall', content: 'Overall' },
      ...board.departments.map((dept) => ({
        key: `dept-${dept}`,
        content: capitalizeLabel(dept),
      })),
      { key: 'actions', content: 'Actions' },
    ],
  };

  const boardRows = board.launches.map((launch) => {
    const deptMap = new Map(
      (launch.byDepartment ?? []).map((entry) => [entry.department, entry])
    );

    return {
      key: launch.launchId,
      cells: [
        {
          key: 'launch',
          content: (
            <Inline space="space.100" alignBlock="center">
              <Text weight="semibold">{launch.name ?? launch.launchId}</Text>
              <Lozenge
                appearance={
                  launch.status === 'released' ? 'inprogress' : 'default'
                }
              >
                {launch.status ?? 'upcoming'}
              </Lozenge>
            </Inline>
          ),
        },
        {
          key: 'project',
          content: <Tag text={launch.projectKey ?? '-'} color="blueLight" />,
        },
        {
          key: 'tminus',
          content: (
            <Lozenge
              appearance={colorToLozengeAppearance(launch.overall?.color)}
            >
              {formatTMinus(launch.tMinusDays)}
            </Lozenge>
          ),
        },
        {
          key: 'overall',
          content: (
            <Lozenge
              appearance={colorToLozengeAppearance(launch.overall?.color)}
              isBold
            >
              {`${launch.overall?.scorePercent ?? 100}% (${(launch.overall?.color ?? 'green').toUpperCase()})`}
            </Lozenge>
          ),
        },
        ...board.departments.map((dept) => {
          const deptSummary = deptMap.get(dept);
          return {
            key: `dept-${dept}`,
            content: deptSummary ? (
              <Lozenge appearance={colorToLozengeAppearance(deptSummary.color)}>
                {`${deptSummary.scorePercent}%`}
              </Lozenge>
            ) : (
              <Text color="color.text.subtlest">—</Text>
            ),
          };
        }),
        {
          key: 'actions',
          content: (
            <Button
              appearance="subtle"
              onClick={() => loadLaunchDetail(launch.launchId)}
            >
              Open
            </Button>
          ),
        },
      ],
    };
  });

  const totalLaunches = board.launches.length;
  const atRiskCount = board.launches.filter(
    (l) => l.overall?.color === 'red' || l.overall?.color === 'yellow'
  ).length;
  const readyCount = board.launches.filter(
    (l) => l.overall?.color === 'green'
  ).length;
  const nextUpcoming =
    board.launches.find((l) => l.status === 'upcoming') ??
    board.launches[0] ??
    null;

  const impactHead = {
    cells: [
      { key: 'issue', content: 'Issue' },
      { key: 'visibility', content: 'Visibility' },
      { key: 'departments', content: 'Impacted Departments' },
      { key: 'source', content: 'Classified By' },
      { key: 'action', content: 'Override' },
    ],
  };

  const impactRows = impactItems.map((item) => ({
    key: item.issueKey,
    cells: [
      {
        key: 'issue',
        content: <Text weight="semibold">{item.issueKey}</Text>,
      },
      {
        key: 'visibility',
        content: (
          <Lozenge appearance={item.customerFacing ? 'success' : 'default'}>
            {item.customerFacing ? 'Customer-facing' : 'Internal'}
          </Lozenge>
        ),
      },
      {
        key: 'departments',
        content: item.departments?.length ? (
          <TagGroup>
            {item.departments.map((d) => (
              <Tag key={`${item.issueKey}-${d}`} text={capitalizeLabel(d)} />
            ))}
          </TagGroup>
        ) : (
          <Text color="color.text.subtlest">None</Text>
        ),
      },
      {
        key: 'source',
        content: (
          <Lozenge appearance={item.source === 'manual' ? 'inprogress' : 'default'}>
            {item.source ?? 'rule'}
          </Lozenge>
        ),
      },
      {
        key: 'action',
        content: (
          <Button
            appearance="subtle"
            isDisabled={impactBusy}
            onClick={() => handleToggleCustomerFacing(item)}
          >
            {item.customerFacing ? 'Mark Internal' : 'Mark Customer-Facing'}
          </Button>
        ),
      },
    ],
  }));

  const approvedAssetCount = assets.filter(
    (a) => a.status === 'approved'
  ).length;

  return (
    <Stack space="space.200">
      <Box xcss={headerBannerStyle}>
        <Inline spread="space-between" alignBlock="center">
          <Text color="color.text.subtle">
            Release readiness and Go-To-Market workspace for cross-functional business teams.
          </Text>
          <Inline space="space.100" alignBlock="center">
            <Lozenge appearance="inprogress">Rovo Launch Copilot</Lozenge>
            <Lozenge appearance="new">GTM Readiness</Lozenge>
          </Inline>
        </Inline>
      </Box>

      <Tabs
        id="launch-control-tabs"
        selected={selectedTab}
        onChange={(index) => setSelectedTab(index)}
      >
        <TabList>
          <Tab>Readiness Board</Tab>
          <Tab>Launch Detail</Tab>
          <Tab>Settings</Tab>
        </TabList>

        <TabPanel>
          <Box xcss={tabPanelBodyStyle}>
            <Stack space="space.250">
            {totalLaunches > 0 && (
              <Inline space="space.200" shouldWrap>
                <Box xcss={kpiCardStyle}>
                  <Stack space="space.075">
                    <Text color="color.text.subtle">Tracked Launches</Text>
                    <Heading as="h2">{String(totalLaunches)}</Heading>
                  </Stack>
                </Box>
                <Box xcss={kpiCardStyle}>
                  <Stack space="space.075">
                    <Text color="color.text.subtle">Needs Attention</Text>
                    <Inline space="space.100" alignBlock="center">
                      <Heading as="h2">{String(atRiskCount)}</Heading>
                      <Lozenge appearance={atRiskCount > 0 ? 'moved' : 'success'}>
                        {atRiskCount > 0 ? 'Action Required' : 'All Clear'}
                      </Lozenge>
                    </Inline>
                  </Stack>
                </Box>
                <Box xcss={kpiCardStyle}>
                  <Stack space="space.075">
                    <Text color="color.text.subtle">On Track</Text>
                    <Inline space="space.100" alignBlock="center">
                      <Heading as="h2">{String(readyCount)}</Heading>
                      <Lozenge appearance="success">Green</Lozenge>
                    </Inline>
                  </Stack>
                </Box>
                {nextUpcoming && (
                  <Box xcss={kpiCardStyle}>
                    <Stack space="space.075">
                      <Text color="color.text.subtle">Next Release</Text>
                      <Inline space="space.100" alignBlock="center">
                        <Heading as="h2">
                          {nextUpcoming.name ?? nextUpcoming.launchId}
                        </Heading>
                        <Lozenge
                          appearance={colorToLozengeAppearance(
                            nextUpcoming.overall?.color
                          )}
                        >
                          {formatTMinus(nextUpcoming.tMinusDays)}
                        </Lozenge>
                      </Inline>
                    </Stack>
                  </Box>
                )}
              </Inline>
            )}

            <Box xcss={cardStyle}>
              <Stack space="space.200">
                <Inline spread="space-between" alignBlock="center">
                  <Stack space="space.025">
                    <Heading as="h2">Release Readiness Matrix</Heading>
                    <Text color="color.text.subtle">
                      Live department readiness across watched Jira Fix Versions.
                    </Text>
                  </Stack>
                  <Inline space="space.100" alignBlock="center">
                    <Button
                      appearance="primary"
                      isDisabled={radarBusy || boardLoading}
                      onClick={handleCheckNow}
                    >
                      Check now
                    </Button>
                    <Button
                      isDisabled={boardLoading || radarBusy}
                      onClick={() => refreshBoard()}
                    >
                      Refresh
                    </Button>
                  </Inline>
                </Inline>

                {boardError && (
                  <SectionMessage
                    appearance="error"
                    title="Failed to load readiness board"
                  >
                    <Text>{boardError}</Text>
                  </SectionMessage>
                )}

                {demoError && (
                  <SectionMessage appearance="error" title="Demo data error">
                    <Text>{demoError}</Text>
                  </SectionMessage>
                )}

                {demoResult && (
                  <SectionMessage
                    appearance="success"
                    title={
                      demoResult.action === 'seed'
                        ? 'Demo data seeded'
                        : 'Demo data reset'
                    }
                  >
                    <Text>{formatDemoResultSummary(demoResult)}</Text>
                  </SectionMessage>
                )}

                {radarStatus && (
                  <SectionMessage
                    appearance={
                      Array.isArray(radarStatus.errors) &&
                      radarStatus.errors.length > 0
                        ? 'warning'
                        : 'success'
                    }
                    title="Release radar scan complete"
                  >
                    <Text>{formatRadarSummary(radarStatus)}</Text>
                  </SectionMessage>
                )}

                {boardLoading ? (
                  <Inline space="space.100" alignBlock="center">
                    <Spinner label="Loading readiness board..." />
                    <Text>Loading readiness board...</Text>
                  </Inline>
                ) : board.launches.length === 0 ? (
                  <Stack space="space.150">
                    <SectionMessage
                      appearance="information"
                      title="No launches tracked yet"
                    >
                      <Text>
                        Save watched projects in Settings and click Check now to discover upcoming releases, or seed sample demo data below.
                      </Text>
                    </SectionMessage>
                    <Inline space="space.100" alignBlock="center">
                      <Button
                        appearance="primary"
                        isDisabled={demoBusy || radarBusy || boardLoading}
                        onClick={handleSeedDemo}
                      >
                        Seed Demo Data
                      </Button>
                      {demoBusy && <Spinner label="Seeding demo data..." />}
                    </Inline>
                  </Stack>
                ) : (
                  <DynamicTable head={boardHead} rows={boardRows} />
                )}
              </Stack>
            </Box>
          </Stack>
          </Box>
        </TabPanel>

        <TabPanel>
          <Box xcss={tabPanelBodyStyle}>
            <Stack space="space.200">
            {!selectedLaunchId ? (
              <Box xcss={cardStyle}>
                <SectionMessage
                  appearance="information"
                  title="No launch selected"
                >
                  <Text>
                    Select a launch from the Readiness Board and click Open to inspect impact, GTM tasks, assets, and post-launch signals.
                  </Text>
                </SectionMessage>
              </Box>
            ) : (
              <Stack space="space.200">
                <Box xcss={cardStyle}>
                  <Stack space="space.150">
                    <Inline spread="space-between" alignBlock="center">
                      <Inline space="space.100" alignBlock="center">
                        <Heading as="h2">
                          {readiness?.launch?.name ?? selectedLaunchId}
                        </Heading>
                        {readiness?.launch?.projectKey && (
                          <Tag
                            text={readiness.launch.projectKey}
                            color="blueLight"
                          />
                        )}
                        {readiness?.overall && (
                          <Lozenge
                            appearance={colorToLozengeAppearance(
                              readiness.overall.color
                            )}
                            isBold
                          >
                            {`${readiness.overall.scorePercent}% (${formatTMinus(readiness.overall.tMinusDays)})`}
                          </Lozenge>
                        )}
                        {readiness?.launch?.releaseDate && (
                          <Text color="color.text.subtle">
                            {`Target: ${readiness.launch.releaseDate}`}
                          </Text>
                        )}
                      </Inline>

                      <ButtonGroup>
                        <Button
                          isDisabled={impactBusy}
                          onClick={() => handleScanImpact(selectedLaunchId)}
                        >
                          Scan Impact
                        </Button>
                        <Button
                          appearance="primary"
                          isDisabled={readinessBusy}
                          onClick={() =>
                            handleReadinessAction(
                              READINESS_RESOLVERS.createGtmTasks,
                              selectedLaunchId
                            )
                          }
                        >
                          Create GTM Tasks
                        </Button>
                        <Button
                          isDisabled={readinessBusy}
                          onClick={() =>
                            handleReadinessAction(
                              READINESS_RESOLVERS.syncGtmTasks,
                              selectedLaunchId
                            )
                          }
                        >
                          Sync GTM Statuses
                        </Button>
                      </ButtonGroup>
                    </Inline>

                    {readiness?.overall && (
                      <ProgressBar
                        appearance={
                          readiness.overall.scorePercent >= 100
                            ? 'success'
                            : 'default'
                        }
                        value={Math.min(
                          1,
                          Math.max(0, (readiness.overall.scorePercent ?? 0) / 100)
                        )}
                      />
                    )}

                    {readinessStatus && (
                      <SectionMessage
                        appearance={
                          Array.isArray(readinessStatus.errors) &&
                          readinessStatus.errors.length > 0
                            ? 'warning'
                            : 'success'
                        }
                        title="GTM task update"
                      >
                        <Text>
                          {formatReadinessActionSummary(readinessStatus)}
                        </Text>
                      </SectionMessage>
                    )}
                  </Stack>
                </Box>

                <Box xcss={cardStyle}>
                  <Stack space="space.150">
                    <Stack space="space.025">
                      <Heading as="h3">Impact Items</Heading>
                      <Text color="color.text.subtle">
                        Engineering issues classified by deterministic rules; manual overrides persist across re-scans.
                      </Text>
                    </Stack>
                    {impactError && (
                      <SectionMessage appearance="error" title="Impact error">
                        <Text>{impactError}</Text>
                      </SectionMessage>
                    )}
                    {impactBusy ? (
                      <Inline space="space.100" alignBlock="center">
                        <Spinner label="Loading impact items..." />
                        <Text>Loading impact items...</Text>
                      </Inline>
                    ) : impactItems.length === 0 ? (
                      <SectionMessage
                        appearance="information"
                        title="No impact items recorded"
                      >
                        <Text>
                          Click Scan Impact to classify issues in this release.
                        </Text>
                      </SectionMessage>
                    ) : (
                      <DynamicTable head={impactHead} rows={impactRows} />
                    )}
                  </Stack>
                </Box>

                <Box xcss={cardStyle}>
                  <Stack space="space.150">
                    <Stack space="space.025">
                      <Heading as="h3">Readiness Breakdown</Heading>
                      <Text color="color.text.subtle">
                        Per-department checklists and linked Jira GTM execution tasks.
                      </Text>
                    </Stack>
                    {readinessError && (
                      <SectionMessage
                        appearance="error"
                        title="Readiness error"
                      >
                        <Text>{readinessError}</Text>
                      </SectionMessage>
                    )}
                    {readinessBusy ? (
                      <Inline space="space.100" alignBlock="center">
                        <Spinner label="Loading readiness..." />
                        <Text>Loading readiness...</Text>
                      </Inline>
                    ) : !readiness || readiness.byDepartment.length === 0 ? (
                      <SectionMessage
                        appearance="information"
                        title="No customer-facing departments affected"
                      >
                        <Text>
                          Mark at least one issue as customer-facing or run Scan Impact first.
                        </Text>
                      </SectionMessage>
                    ) : (
                      <Stack space="space.150">
                        {readiness.byDepartment.map((dept) => (
                          <Box key={dept.department} xcss={subCardStyle}>
                            <Stack space="space.100">
                              <Inline spread="space-between" alignBlock="center">
                                <Text weight="semibold">
                                  {capitalizeLabel(dept.department)}
                                </Text>
                                <Lozenge
                                  appearance={colorToLozengeAppearance(
                                    dept.color
                                  )}
                                >
                                  {`${dept.scorePercent}% (${dept.done}/${dept.required})`}
                                </Lozenge>
                              </Inline>
                              <ProgressBar
                                appearance={
                                  dept.scorePercent >= 100
                                    ? 'success'
                                    : 'default'
                                }
                                value={Math.min(
                                  1,
                                  Math.max(0, (dept.scorePercent ?? 0) / 100)
                                )}
                              />
                              <Stack space="space.075">
                                {dept.items.map((item) => (
                                  <Inline
                                    key={`${item.department}:${item.taskType}`}
                                    space="space.100"
                                    alignBlock="center"
                                  >
                                    <Lozenge
                                      appearance={taskStatusToLozenge(
                                        item.status
                                      )}
                                    >
                                      {item.status}
                                    </Lozenge>
                                    <Text>{item.taskType}</Text>
                                    {item.gtmIssueKey && (
                                      <Tag
                                        text={item.gtmIssueKey}
                                        color="purpleLight"
                                      />
                                    )}
                                  </Inline>
                                ))}
                              </Stack>
                            </Stack>
                          </Box>
                        ))}
                      </Stack>
                    )}
                  </Stack>
                </Box>

                <Box xcss={cardStyle}>
                  <Stack space="space.150">
                    <Inline spread="space-between" alignBlock="center">
                      <Stack space="space.025">
                        <Inline space="space.100" alignBlock="center">
                          <Heading as="h3">Launch Assets</Heading>
                          {assets.length > 0 && (
                            <Lozenge
                              appearance={
                                approvedAssetCount === assets.length
                                  ? 'success'
                                  : 'moved'
                              }
                            >
                              {`${approvedAssetCount}/${assets.length} approved`}
                            </Lozenge>
                          )}
                        </Inline>
                        <Text color="color.text.subtle">
                          Role-based enablement drafts grounded in engineering source issue keys.
                        </Text>
                      </Stack>

                      <ButtonGroup>
                        <Button
                          appearance="primary"
                          isDisabled={assetsBusy}
                          onClick={() => handleGenerateAssets(selectedLaunchId)}
                        >
                          Generate Assets
                        </Button>
                        <Button
                          isDisabled={assetsBusy}
                          onClick={() => handleExportMarkdown(selectedLaunchId)}
                        >
                          Export Markdown
                        </Button>
                      </ButtonGroup>
                    </Inline>

                    {assetsError && (
                      <SectionMessage
                        appearance="error"
                        title="Launch assets error"
                      >
                        <Text>{assetsError}</Text>
                      </SectionMessage>
                    )}

                    {assetsBusy ? (
                      <Inline space="space.100" alignBlock="center">
                        <Spinner label="Loading launch assets..." />
                        <Text>Loading launch assets...</Text>
                      </Inline>
                    ) : assets.length === 0 ? (
                      <SectionMessage
                        appearance="information"
                        title="No launch assets generated"
                      >
                        <Text>
                          Click Generate Assets to create role-based Markdown drafts for this launch.
                        </Text>
                      </SectionMessage>
                    ) : (
                      <Stack space="space.150">
                        {assets.map((asset, idx) => {
                          const isEditing = editingAssetType === asset.type;
                          const isApproved = asset.status === 'approved';
                          const isExpanded =
                            expandedAssets[asset.type] ?? idx === 0;
                          const sources = Array.isArray(asset.sourceIssueKeys)
                            ? asset.sourceIssueKeys
                            : [];

                          return (
                            <Box key={asset.type} xcss={subCardStyle}>
                              <Stack space="space.100">
                                <Inline
                                  spread="space-between"
                                  alignBlock="center"
                                >
                                  <Inline space="space.100" alignBlock="center">
                                    <Heading as="h4">
                                      {getAssetRoleTitle(asset.type)}
                                    </Heading>
                                    <Lozenge
                                      appearance={
                                        isApproved ? 'success' : 'moved'
                                      }
                                    >
                                      {asset.status ?? 'draft'}
                                    </Lozenge>
                                  </Inline>

                                  <ButtonGroup>
                                    <Button
                                      appearance="subtle"
                                      onClick={() =>
                                        setExpandedAssets((prev) => ({
                                          ...prev,
                                          [asset.type]: !isExpanded,
                                        }))
                                      }
                                    >
                                      {isExpanded ? 'Hide Draft' : 'Show Draft'}
                                    </Button>
                                    <Button
                                      isDisabled={assetsBusy}
                                      onClick={() =>
                                        handleToggleAssetApproval(asset)
                                      }
                                    >
                                      {isApproved ? 'Unapprove' : 'Approve'}
                                    </Button>
                                    {!isEditing && (
                                      <Button
                                        isDisabled={assetsBusy}
                                        onClick={() => {
                                          setExpandedAssets((prev) => ({
                                            ...prev,
                                            [asset.type]: true,
                                          }));
                                          handleStartEditAsset(asset);
                                        }}
                                      >
                                        Edit
                                      </Button>
                                    )}
                                  </ButtonGroup>
                                </Inline>

                                {sources.length > 0 && (
                                  <Inline space="space.075" alignBlock="center">
                                    <Text color="color.text.subtle">
                                      Sources:
                                    </Text>
                                    <TagGroup>
                                      {sources.map((key) => (
                                        <Tag
                                          key={`${asset.type}-${key}`}
                                          text={key}
                                          color="blueLight"
                                        />
                                      ))}
                                    </TagGroup>
                                  </Inline>
                                )}

                                {isEditing ? (
                                  <Stack space="space.100">
                                    <TextArea
                                      name={`asset-content-${asset.type}`}
                                      value={assetDraftContent}
                                      onChange={(e) =>
                                        setAssetDraftContent(e.target.value)
                                      }
                                    />
                                    <ButtonGroup>
                                      <Button
                                        appearance="primary"
                                        isDisabled={assetsBusy}
                                        onClick={() => handleSaveAsset(asset)}
                                      >
                                        Save
                                      </Button>
                                      <Button
                                        isDisabled={assetsBusy}
                                        onClick={handleCancelEditAsset}
                                      >
                                        Cancel
                                      </Button>
                                    </ButtonGroup>
                                  </Stack>
                                ) : (
                                  isExpanded && (
                                    <CodeBlock
                                      language="markdown"
                                      text={asset.content ?? ''}
                                    />
                                  )
                                )}
                              </Stack>
                            </Box>
                          );
                        })}
                      </Stack>
                    )}

                    {exportedMarkdown !== null && (
                      <Box xcss={subCardStyle}>
                        <Stack space="space.100">
                          <Inline spread="space-between" alignBlock="center">
                            <Heading as="h4">Exported Markdown Bundle</Heading>
                            <Button
                              appearance="subtle"
                              onClick={() => setExportedMarkdown(null)}
                            >
                              Hide Export
                            </Button>
                          </Inline>
                          <CodeBlock
                            language="markdown"
                            text={exportedMarkdown}
                          />
                        </Stack>
                      </Box>
                    )}
                  </Stack>
                </Box>

                <Box xcss={cardStyle}>
                  <Stack space="space.150">
                    <Inline spread="space-between" alignBlock="center">
                      <Stack space="space.025">
                        <Heading as="h3">Affected Customers (JSM)</Heading>
                        <Text color="color.text.subtle">
                          Linked JSM customer requests grouped by organization with human-reviewed draft replies.
                        </Text>
                      </Stack>
                      <Button
                        appearance="primary"
                        isDisabled={customersBusy}
                        onClick={() =>
                          handleScanAffectedCustomers(selectedLaunchId)
                        }
                      >
                        Scan Affected Customers
                      </Button>
                    </Inline>

                    {customersError && (
                      <SectionMessage
                        appearance="error"
                        title="Affected customers error"
                      >
                        <Text>{customersError}</Text>
                      </SectionMessage>
                    )}

                    {customersUnavailable && (
                      <SectionMessage
                        appearance="warning"
                        title="JSM unavailable"
                      >
                        <Text>{customersUnavailable}</Text>
                      </SectionMessage>
                    )}

                    {customersBusy ? (
                      <Inline space="space.100" alignBlock="center">
                        <Spinner label="Loading affected customers..." />
                        <Text>Loading affected customers...</Text>
                      </Inline>
                    ) : !customersUnavailable && customerGroups.length === 0 ? (
                      <SectionMessage
                        appearance="information"
                        title="No affected customer requests recorded"
                      >
                        <Text>
                          Click Scan Affected Customers to find linked JSM requests and generate draft fixed replies.
                        </Text>
                      </SectionMessage>
                    ) : (
                      <Stack space="space.150">
                        {customerGroups.map((group) => (
                          <Box key={group.organization} xcss={subCardStyle}>
                            <Stack space="space.100">
                              <Heading as="h4">
                                {`${group.organization} (${group.count})`}
                              </Heading>
                              {group.requests.map((req) => {
                                const isApproved =
                                  req.replyStatus === 'approved';
                                const sources = Array.isArray(
                                  req.sourceIssueKeys
                                )
                                  ? req.sourceIssueKeys
                                  : [];
                                return (
                                  <Stack
                                    key={req.requestKey}
                                    space="space.075"
                                  >
                                    <Inline
                                      spread="space-between"
                                      alignBlock="center"
                                    >
                                      <Inline
                                        space="space.100"
                                        alignBlock="center"
                                      >
                                        <Text weight="semibold">
                                          {req.requestKey}
                                        </Text>
                                        <Lozenge
                                          appearance={
                                            isApproved ? 'success' : 'moved'
                                          }
                                        >
                                          {req.replyStatus ?? 'draft'}
                                        </Lozenge>
                                        {req.reporter && (
                                          <Text color="color.text.subtle">
                                            {`Reporter: ${req.reporter}`}
                                          </Text>
                                        )}
                                      </Inline>
                                      <Button
                                        isDisabled={customersBusy}
                                        onClick={() =>
                                          handleToggleCustomerReplyApproval(req)
                                        }
                                      >
                                        {isApproved
                                          ? 'Unapprove'
                                          : 'Approve Reply'}
                                      </Button>
                                    </Inline>
                                    {sources.length > 0 && (
                                      <TagGroup>
                                        {sources.map((key) => (
                                          <Tag
                                            key={`${req.requestKey}-${key}`}
                                            text={key}
                                            color="blueLight"
                                          />
                                        ))}
                                      </TagGroup>
                                    )}
                                    <CodeBlock
                                      language="markdown"
                                      text={req.replyDraft ?? ''}
                                    />
                                  </Stack>
                                );
                              })}
                            </Stack>
                          </Box>
                        ))}
                      </Stack>
                    )}
                  </Stack>
                </Box>

                <Box xcss={cardStyle}>
                  <Stack space="space.150">
                    <Inline spread="space-between" alignBlock="center">
                      <Stack space="space.025">
                        <Heading as="h3">Post-Launch Pulse (7d vs 14d)</Heading>
                        <Text color="color.text.subtle">
                          Compares 7-day post-release JSM ticket volume against the 14-day pre-release baseline.
                        </Text>
                      </Stack>
                      <Button
                        appearance="primary"
                        isDisabled={pulseBusy}
                        onClick={() => handleRefreshPulse(selectedLaunchId)}
                      >
                        Refresh Pulse
                      </Button>
                    </Inline>

                    {pulseError && (
                      <SectionMessage appearance="error" title="Pulse error">
                        <Text>{pulseError}</Text>
                      </SectionMessage>
                    )}

                    {pulseUnavailable && (
                      <SectionMessage
                        appearance="warning"
                        title="JSM unavailable"
                      >
                        <Text>{pulseUnavailable}</Text>
                      </SectionMessage>
                    )}

                    {pulseBusy ? (
                      <Inline space="space.100" alignBlock="center">
                        <Spinner label="Loading post-launch pulse..." />
                        <Text>Loading post-launch pulse...</Text>
                      </Inline>
                    ) : !pulseUnavailable && !pulseData?.latest ? (
                      <SectionMessage
                        appearance="information"
                        title="No pulse snapshot recorded"
                      >
                        <Text>
                          Click Refresh Pulse to compare 7-day post-release JSM ticket volume against the 14-day pre-release baseline.
                        </Text>
                      </SectionMessage>
                    ) : pulseData?.latest ? (
                      <Stack space="space.150">
                        {pulseData.latest.alert && (
                          <SectionMessage
                            appearance="warning"
                            title="Post-launch ticket spike detected"
                          >
                            <Text>
                              {`Post-release JSM tickets (${pulseData.latest.postReleaseCount} over 7d, ${pulseData.latest.postDailyAvg}/day) exceeded the 14-day baseline (${pulseData.latest.baselineDailyAvg}/day, ratio ${pulseData.latest.ratio}x).`}
                            </Text>
                          </SectionMessage>
                        )}
                        <Inline space="space.150" shouldWrap>
                          <Box xcss={subCardStyle}>
                            <Stack space="space.050">
                              <Text color="color.text.subtle">Status</Text>
                              <Lozenge
                                appearance={
                                  pulseData.latest.alert ? 'removed' : 'success'
                                }
                                isBold
                              >
                                {pulseData.latest.alert
                                  ? 'Spike Alert'
                                  : 'Normal'}
                              </Lozenge>
                            </Stack>
                          </Box>
                          <Box xcss={subCardStyle}>
                            <Stack space="space.050">
                              <Text color="color.text.subtle">7d Tickets</Text>
                              <Text weight="semibold">
                                {String(pulseData.latest.postReleaseCount)}
                              </Text>
                            </Stack>
                          </Box>
                          <Box xcss={subCardStyle}>
                            <Stack space="space.050">
                              <Text color="color.text.subtle">
                                14d Baseline Avg
                              </Text>
                              <Text weight="semibold">
                                {`${pulseData.latest.baselineDailyAvg}/day`}
                              </Text>
                            </Stack>
                          </Box>
                          <Box xcss={subCardStyle}>
                            <Stack space="space.050">
                              <Text color="color.text.subtle">7d Post Avg</Text>
                              <Text weight="semibold">
                                {`${pulseData.latest.postDailyAvg}/day`}
                              </Text>
                            </Stack>
                          </Box>
                          <Box xcss={subCardStyle}>
                            <Stack space="space.050">
                              <Text color="color.text.subtle">Ratio</Text>
                              <Text weight="semibold">
                                {`${pulseData.latest.ratio}x`}
                              </Text>
                            </Stack>
                          </Box>
                          <Box xcss={subCardStyle}>
                            <Stack space="space.050">
                              <Text color="color.text.subtle">Snapshot</Text>
                              <Text weight="semibold">
                                {pulseData.latest.date}
                              </Text>
                            </Stack>
                          </Box>
                        </Inline>
                      </Stack>
                    ) : null}
                  </Stack>
                </Box>
              </Stack>
            )}
          </Stack>
          </Box>
        </TabPanel>

        <TabPanel>
          <Box xcss={tabPanelBodyStyle}>
            <Stack space="space.200">
            <Box xcss={cardStyle}>
              <Stack space="space.150">
                <Stack space="space.025">
                  <Heading as="h2">Workspace Settings</Heading>
                  <Text color="color.text.subtle">
                    Configure watched engineering projects, GTM target project, departments, and readiness thresholds.
                  </Text>
                </Stack>
                {settingsError && (
                  <SectionMessage appearance="error" title="Settings error">
                    <Text>{settingsError}</Text>
                  </SectionMessage>
                )}
                {settingsSaved && (
                  <SectionMessage appearance="success" title="Settings saved">
                    <Text>Launch Control settings were updated.</Text>
                  </SectionMessage>
                )}
                <Stack space="space.100">
                  <Label labelFor="watchedProjects">
                    Watched Projects (comma-separated)
                  </Label>
                  <Textfield
                    id="watchedProjects"
                    name="watchedProjects"
                    value={watchedProjectsInput}
                    onChange={(e) => setWatchedProjectsInput(e.target.value)}
                    placeholder="e.g. APP, CORE"
                  />
                  <Label labelFor="gtmProjectKey">GTM Project Key</Label>
                  <Textfield
                    id="gtmProjectKey"
                    name="gtmProjectKey"
                    value={gtmProjectKey}
                    onChange={(e) => setGtmProjectKey(e.target.value)}
                    placeholder="GTM"
                  />
                  <Label labelFor="departments">
                    Departments (comma-separated)
                  </Label>
                  <Textfield
                    id="departments"
                    name="departments"
                    value={departmentsInput}
                    onChange={(e) => setDepartmentsInput(e.target.value)}
                    placeholder="support, sales, marketing, docs, legal"
                  />
                </Stack>

                <Inline space="space.200" shouldWrap>
                  <Stack space="space.050">
                    <Label labelFor="lookaheadDays">Lookahead Days</Label>
                    <Textfield
                      id="lookaheadDays"
                      name="lookaheadDays"
                      value={lookaheadDays}
                      onChange={(e) => setLookaheadDays(e.target.value)}
                      placeholder="14"
                    />
                  </Stack>
                  <Stack space="space.050">
                    <Label labelFor="redDays">Red Threshold (days)</Label>
                    <Textfield
                      id="redDays"
                      name="redDays"
                      value={redDays}
                      onChange={(e) => setRedDays(e.target.value)}
                      placeholder="3"
                    />
                  </Stack>
                  <Stack space="space.050">
                    <Label labelFor="yellowDays">Yellow Threshold (days)</Label>
                    <Textfield
                      id="yellowDays"
                      name="yellowDays"
                      value={yellowDays}
                      onChange={(e) => setYellowDays(e.target.value)}
                      placeholder="7"
                    />
                  </Stack>
                </Inline>

                <Inline space="space.100" alignBlock="center">
                  <Button
                    appearance="primary"
                    isDisabled={settingsBusy}
                    onClick={handleSaveSettings}
                  >
                    Save Settings
                  </Button>
                  {settingsBusy && <Spinner label="Saving settings..." />}
                </Inline>
              </Stack>
            </Box>

            <Box xcss={cardStyle}>
              <Stack space="space.150">
                <Stack space="space.025">
                  <Heading as="h3">Demo Data (F10)</Heading>
                  <Text color="color.text.subtle">
                    Seed sample Jira versions, issues, readiness checklists, and launch assets for a one-click demo, or reset all demo data cleanly.
                  </Text>
                </Stack>
                {demoError && (
                  <SectionMessage appearance="error" title="Demo data error">
                    <Text>{demoError}</Text>
                  </SectionMessage>
                )}
                {demoResult && (
                  <SectionMessage
                    appearance="success"
                    title={
                      demoResult.action === 'seed'
                        ? 'Demo data seeded'
                        : 'Demo data reset'
                    }
                  >
                    <Text>{formatDemoResultSummary(demoResult)}</Text>
                  </SectionMessage>
                )}
                <Inline space="space.100" alignBlock="center">
                  <ButtonGroup>
                    <Button
                      appearance="primary"
                      isDisabled={demoBusy || settingsBusy}
                      onClick={handleSeedDemo}
                    >
                      Seed Demo Data
                    </Button>
                    <Button
                      appearance="danger"
                      isDisabled={demoBusy || settingsBusy}
                      onClick={handleResetDemo}
                    >
                      Reset Demo Data
                    </Button>
                  </ButtonGroup>
                  {demoBusy && <Spinner label="Running demo data action..." />}
                </Inline>
              </Stack>
            </Box>
          </Stack>
          </Box>
        </TabPanel>
      </Tabs>
    </Stack>
  );
}

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
