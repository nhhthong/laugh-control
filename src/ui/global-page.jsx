import React from 'react';
import ForgeReconciler, { Heading, Stack, Text } from '@forge/react';

function App() {
  return (
    <Stack space="space.100">
      <Heading as="h1">Launch Control</Heading>
      <Text>Release readiness and Go-To-Market workspace.</Text>
    </Stack>
  );
}

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
