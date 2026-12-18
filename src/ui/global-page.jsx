import React, { useEffect, useState } from 'react';
import ForgeReconciler, {
  Button,
  ButtonGroup,
  CodeBlock,
  Heading,
  Label,
  Stack,
  Text,
  Textfield,
} from '@forge/react';
import { invoke } from '@forge/bridge';

export const SPIKE_RESOLVERS = {
  runGtmSpike: 'runGtmSpike',
  getVersionSpikeLog: 'getVersionSpikeLog',
  runConfluenceSpike: 'runConfluenceSpike',
  runJsmSpike: 'runJsmSpike',
};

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

function formatTMinus(tMinusDays) {
  if (typeof tMinusDays !== 'number' || !Number.isFinite(tMinusDays)) {
    return 'N/A';
  }
  if (tMinusDays >= 0) {
    return `T-${tMinusDays}d`;
  }
  return `T+${Math.abs(tMinusDays)}d`;
}

function App() {
  const [jsmIssueKey, setJsmIssueKey] = useState('GTM-1');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);

  const [watchedProjectsInput, setWatchedProjectsInput] = useState('');
  const [gtmProjectKey, setGtmProjectKey] = useState('GTM');
  const [departmentsInput, setDepartmentsInput] = useState(
    'support, sales, marketing, docs, legal'
  );
  const [lookaheadDays, setLookaheadDays] = useState('14');
  const [redDays, setRedDays] = useState('3');
  const [yellowDays, setYellowDays] = useState('7');
  const [settingsBusy, setSettingsBusy] = useState(false);
  const [settingsStatus, setSettingsStatus] = useState(null);

  const [launches, setLaunches] = useState([]);
  const [radarBusy, setRadarBusy] = useState(false);
  const [radarStatus, setRadarStatus] = useState(null);

  const [selectedLaunchId, setSelectedLaunchId] = useState(null);
  const [impactItems, setImpactItems] = useState([]);
  const [impactBusy, setImpactBusy] = useState(false);
  const [impactStatus, setImpactStatus] = useState(null);

  const [readiness, setReadiness] = useState(null);
  const [readinessBusy, setReadinessBusy] = useState(false);
  const [readinessStatus, setReadinessStatus] = useState(null);

  useEffect(() => {
    let active = true;
    async function loadSettings() {
      setSettingsBusy(true);
      try {
        const settings = await invoke(SETTINGS_RESOLVERS.getSettings);
        if (!active || !settings) {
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
        if (active) {
          setSettingsStatus({ error: err?.message || String(err) });
        }
      } finally {
        if (active) {
          setSettingsBusy(false);
        }
      }
    }
    loadSettings();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    async function loadLaunches() {
      try {
        const items = await invoke(RADAR_RESOLVERS.listLaunches);
        if (active && Array.isArray(items)) {
          setLaunches(items);
        }
      } catch (err) {
        if (active) {
          setRadarStatus({ error: err?.message || String(err) });
        }
      }
    }
    loadLaunches();
    return () => {
      active = false;
    };
  }, []);

  async function handleCheckNow() {
    setRadarBusy(true);
    setRadarStatus(null);
    try {
      const scanResult = await invoke(RADAR_RESOLVERS.checkNow);
      const items = await invoke(RADAR_RESOLVERS.listLaunches);
      if (Array.isArray(items)) {
        setLaunches(items);
      }
      setRadarStatus(scanResult);
    } catch (err) {
      setRadarStatus({ error: err?.message || String(err) });
    } finally {
      setRadarBusy(false);
    }
  }

  async function handleViewImpact(launchId) {
    setSelectedLaunchId(launchId);
    setImpactBusy(true);
    setImpactStatus(null);
    try {
      const items = await invoke(IMPACT_RESOLVERS.listLaunchImpact, {
        launchId,
      });
      setImpactItems(Array.isArray(items) ? items : []);
    } catch (err) {
      setImpactStatus({ error: err?.message || String(err) });
    } finally {
      setImpactBusy(false);
    }
  }

  async function handleScanImpact(launchId) {
    setSelectedLaunchId(launchId);
    setImpactBusy(true);
    setImpactStatus(null);
    try {
      const res = await invoke(IMPACT_RESOLVERS.scanLaunchImpact, {
        launchId,
      });
      setImpactItems(Array.isArray(res?.items) ? res.items : []);
      setImpactStatus({ scannedLaunchId: launchId, count: res?.items?.length ?? 0 });
    } catch (err) {
      setImpactStatus({ error: err?.message || String(err) });
    } finally {
      setImpactBusy(false);
    }
  }

  async function handleViewReadiness(launchId) {
    setSelectedLaunchId(launchId);
    setReadinessBusy(true);
    setReadinessStatus(null);
    try {
      const summary = await invoke(READINESS_RESOLVERS.getLaunchReadiness, {
        launchId,
      });
      setReadiness(summary ?? null);
    } catch (err) {
      setReadiness(null);
      setReadinessStatus({ error: err?.message || String(err) });
    } finally {
      setReadinessBusy(false);
    }
  }

  async function handleReadinessAction(resolverName, launchId) {
    if (!launchId) {
      return;
    }
    setReadinessBusy(true);
    setReadinessStatus(null);
    try {
      const actionResult = await invoke(resolverName, { launchId });
      const summary = await invoke(READINESS_RESOLVERS.getLaunchReadiness, {
        launchId,
      });
      setReadiness(summary ?? null);
      setReadinessStatus(actionResult);
    } catch (err) {
      setReadinessStatus({ error: err?.message || String(err) });
    } finally {
      setReadinessBusy(false);
    }
  }

  async function handleToggleCustomerFacing(item) {
    setImpactBusy(true);
    setImpactStatus(null);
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
    } catch (err) {
      setImpactStatus({ error: err?.message || String(err) });
    } finally {
      setImpactBusy(false);
    }
  }

  async function handleSaveSettings() {
    setSettingsBusy(true);
    setSettingsStatus(null);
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
      setSettingsStatus({ saved });
    } catch (err) {
      setSettingsStatus({ error: err?.message || String(err) });
    } finally {
      setSettingsBusy(false);
    }
  }

  async function runSpike(name, payload) {
    setBusy(true);
    try {
      const data = await invoke(name, payload);
      setResult({ resolver: name, data });
    } catch (err) {
      setResult({ resolver: name, error: err?.message || String(err) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Stack space="space.200">
      <Heading as="h1">Launch Control</Heading>
      <Text>Release readiness and Go-To-Market workspace.</Text>

      <Heading as="h2">Release Radar</Heading>
      <Button
        appearance="primary"
        isDisabled={radarBusy}
        onClick={handleCheckNow}
      >
        Check now
      </Button>
      {launches.length === 0 ? (
        <Text>No launches discovered yet. Save watched projects and click Check now.</Text>
      ) : (
        <Stack space="space.100">
          {launches.map((launch) => (
            <Stack key={launch.launchId} space="space.050">
              <Text>
                {`${launch.name ?? launch.versionId} | ${launch.projectKey ?? '-'} | ${launch.status} | ${launch.releaseDate ?? 'No date'} | ${formatTMinus(launch.tMinusDays)}`}
              </Text>
              <ButtonGroup>
                <Button
                  isDisabled={impactBusy}
                  onClick={() => handleScanImpact(launch.launchId)}
                >
                  Scan Impact
                </Button>
                <Button
                  isDisabled={impactBusy}
                  onClick={() => handleViewImpact(launch.launchId)}
                >
                  View Impact
                </Button>
                <Button
                  isDisabled={readinessBusy}
                  onClick={() => handleViewReadiness(launch.launchId)}
                >
                  View Readiness
                </Button>
              </ButtonGroup>
            </Stack>
          ))}
        </Stack>
      )}
      {radarStatus && (
        <CodeBlock
          language="json"
          text={JSON.stringify(radarStatus, null, 2)}
        />
      )}

      <Heading as="h2">Impact Classification</Heading>
      {!selectedLaunchId ? (
        <Text>Select a launch and click Scan Impact or View Impact to inspect affected issues.</Text>
      ) : (
        <Stack space="space.100">
          <Text>{`Launch: ${selectedLaunchId}`}</Text>
          {impactItems.length === 0 ? (
            <Text>No impact items recorded for this launch.</Text>
          ) : (
            impactItems.map((item) => (
              <Stack key={item.issueKey} space="space.050">
                <Text>
                  {`${item.issueKey} | ${item.customerFacing ? 'Customer-facing' : 'Internal'} | depts: ${item.departments?.length ? item.departments.join(', ') : 'none'} | source: ${item.source}`}
                </Text>
                <Button
                  isDisabled={impactBusy}
                  onClick={() => handleToggleCustomerFacing(item)}
                >
                  {item.customerFacing ? 'Mark Internal' : 'Mark Customer-Facing'}
                </Button>
              </Stack>
            ))
          )}
        </Stack>
      )}
      {impactStatus && (
        <CodeBlock
          language="json"
          text={JSON.stringify(impactStatus, null, 2)}
        />
      )}

      <Heading as="h2">Readiness</Heading>
      {!readiness ? (
        <Text>Select a launch and click View Readiness to inspect readiness scores.</Text>
      ) : (
        <Stack space="space.100">
          <Text>
            {`Launch: ${readiness.launch?.name ?? readiness.launch?.launchId} | Overall: ${readiness.overall.scorePercent}% (${readiness.overall.done}/${readiness.overall.required}) | Status: ${readiness.overall.color.toUpperCase()} | ${formatTMinus(readiness.overall.tMinusDays)}`}
          </Text>
          <ButtonGroup>
            <Button
              appearance="primary"
              isDisabled={readinessBusy}
              onClick={() =>
                handleReadinessAction(
                  READINESS_RESOLVERS.createGtmTasks,
                  readiness.launch?.launchId ?? selectedLaunchId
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
                  readiness.launch?.launchId ?? selectedLaunchId
                )
              }
            >
              Sync GTM Statuses
            </Button>
          </ButtonGroup>
          {readiness.byDepartment.length === 0 ? (
            <Text>No customer-facing departments affected yet. Run Scan Impact first.</Text>
          ) : (
            readiness.byDepartment.map((dept) => (
              <Stack key={dept.department} space="space.050">
                <Text>
                  {`${dept.department}: ${dept.scorePercent}% (${dept.done}/${dept.required}) | ${dept.color.toUpperCase()}`}
                </Text>
                {dept.items.map((item) => (
                  <Text key={`${item.department}:${item.taskType}`}>
                    {`- ${item.taskType} [${item.status}]${item.gtmIssueKey ? ` (${item.gtmIssueKey})` : ''}`}
                  </Text>
                ))}
              </Stack>
            ))
          )}
        </Stack>
      )}
      {readinessStatus && (
        <CodeBlock
          language="json"
          text={JSON.stringify(readinessStatus, null, 2)}
        />
      )}

      <Heading as="h2">Settings</Heading>
      <Label labelFor="watchedProjects">Watched Projects (comma-separated)</Label>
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
      <Label labelFor="departments">Departments (comma-separated)</Label>
      <Textfield
        id="departments"
        name="departments"
        value={departmentsInput}
        onChange={(e) => setDepartmentsInput(e.target.value)}
        placeholder="support, sales, marketing, docs, legal"
      />
      <Label labelFor="lookaheadDays">Lookahead Days</Label>
      <Textfield
        id="lookaheadDays"
        name="lookaheadDays"
        value={lookaheadDays}
        onChange={(e) => setLookaheadDays(e.target.value)}
        placeholder="14"
      />
      <Label labelFor="redDays">Red Threshold (days)</Label>
      <Textfield
        id="redDays"
        name="redDays"
        value={redDays}
        onChange={(e) => setRedDays(e.target.value)}
        placeholder="3"
      />
      <Label labelFor="yellowDays">Yellow Threshold (days)</Label>
      <Textfield
        id="yellowDays"
        name="yellowDays"
        value={yellowDays}
        onChange={(e) => setYellowDays(e.target.value)}
        placeholder="7"
      />
      <Button
        appearance="primary"
        isDisabled={settingsBusy}
        onClick={handleSaveSettings}
      >
        Save Settings
      </Button>
      {settingsStatus && (
        <CodeBlock
          language="json"
          text={JSON.stringify(settingsStatus, null, 2)}
        />
      )}

      <Heading as="h2">E0 Spike Runner</Heading>
      <ButtonGroup>
        <Button
          appearance="primary"
          isDisabled={busy}
          onClick={() => runSpike(SPIKE_RESOLVERS.runGtmSpike, {})}
        >
          Run GTM Spike
        </Button>
        <Button
          isDisabled={busy}
          onClick={() => runSpike(SPIKE_RESOLVERS.getVersionSpikeLog, {})}
        >
          Get Version Trigger Log
        </Button>
        <Button
          isDisabled={busy}
          onClick={() => runSpike(SPIKE_RESOLVERS.runConfluenceSpike, {})}
        >
          Run Confluence 401 Spike
        </Button>
        <Button
          isDisabled={busy}
          onClick={() =>
            runSpike(SPIKE_RESOLVERS.runJsmSpike, { issueKey: jsmIssueKey })
          }
        >
          Run JSM Spike
        </Button>
      </ButtonGroup>
      <Textfield
        name="jsmIssueKey"
        value={jsmIssueKey}
        onChange={(e) => setJsmIssueKey(e.target.value)}
        placeholder="Issue key for JSM spike (e.g. GTM-1)"
      />
      {result && (
        <CodeBlock
          language="json"
          text={JSON.stringify(result, null, 2)}
        />
      )}
    </Stack>
  );
}

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
