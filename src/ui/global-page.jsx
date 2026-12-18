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

function App() {
  const [jsmIssueKey, setJsmIssueKey] = useState('GTM-1');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);

  const [watchedProjectsInput, setWatchedProjectsInput] = useState('');
  const [gtmProjectKey, setGtmProjectKey] = useState('GTM');
  const [lookaheadDays, setLookaheadDays] = useState('14');
  const [settingsBusy, setSettingsBusy] = useState(false);
  const [settingsStatus, setSettingsStatus] = useState(null);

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
        setLookaheadDays(String(settings.lookaheadDays ?? 14));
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

  async function handleSaveSettings() {
    setSettingsBusy(true);
    setSettingsStatus(null);
    try {
      const watchedProjects = watchedProjectsInput
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const saved = await invoke(SETTINGS_RESOLVERS.saveSettings, {
        watchedProjects,
        gtmProjectKey: gtmProjectKey.trim(),
        lookaheadDays: Number(lookaheadDays),
      });
      setWatchedProjectsInput(saved.watchedProjects.join(', '));
      setGtmProjectKey(saved.gtmProjectKey);
      setLookaheadDays(String(saved.lookaheadDays));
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
      <Label labelFor="lookaheadDays">Lookahead Days</Label>
      <Textfield
        id="lookaheadDays"
        name="lookaheadDays"
        value={lookaheadDays}
        onChange={(e) => setLookaheadDays(e.target.value)}
        placeholder="14"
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
