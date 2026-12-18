import React, { useState } from 'react';
import ForgeReconciler, {
  Button,
  ButtonGroup,
  CodeBlock,
  Heading,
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

function App() {
  const [jsmIssueKey, setJsmIssueKey] = useState('GTM-1');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);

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
