import React from 'react';
import ForgeReconciler, { Heading, Stack, Text } from '@forge/react';

export const SPIKE_RESOLVERS = {
  runGtmSpike: 'runGtmSpike',
  getVersionSpikeLog: 'getVersionSpikeLog',
};

function App() {
  return (
    <Stack space="space.100">
      <Heading as="h1">Launch Control</Heading>
      <Text>Release readiness and Go-To-Market workspace.</Text>
      <Text>
        E0 Spike resolvers ready: GTM task creation (runGtmSpike) and version trigger log
        (getVersionSpikeLog).
      </Text>
    </Stack>
  );
}

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
