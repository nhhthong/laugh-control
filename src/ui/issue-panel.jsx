import React, { useEffect, useState } from 'react';
import ForgeReconciler, {
  Heading,
  Inline,
  Lozenge,
  SectionMessage,
  Spinner,
  Stack,
  Text,
  useProductContext,
} from '@forge/react';
import { invoke } from '@forge/bridge';

const STATUS_TO_LOZENGE = {
  done: 'success',
  'in-progress': 'inprogress',
  todo: 'default',
};

function statusToAppearance(status) {
  return STATUS_TO_LOZENGE[status] ?? 'default';
}

function GtmTaskView({ gtmTasks }) {
  return (
    <Stack space="space.150">
      <Heading as="h3">GTM Readiness Task</Heading>
      {gtmTasks.map((task) => (
        <Stack
          key={`${task.launchId}-${task.department}-${task.taskType}`}
          space="space.075"
        >
          <Inline space="space.100" alignBlock="center">
            <Text>
              Launch: {task.launchName}
              {task.releaseDate ? ` (Release: ${task.releaseDate})` : ''}
            </Text>
            <Lozenge appearance={statusToAppearance(task.status)}>
              {task.status}
            </Lozenge>
          </Inline>
          <Text>
            Department: {task.department} | Task: {task.taskType}
          </Text>
          <Text>
            Source issues:{' '}
            {Array.isArray(task.sourceIssueKeys) &&
            task.sourceIssueKeys.length > 0
              ? task.sourceIssueKeys.join(', ')
              : 'None'}
          </Text>
        </Stack>
      ))}
    </Stack>
  );
}

function EngineeringIssueView({ engineeringImpacts }) {
  return (
    <Stack space="space.150">
      <Heading as="h3">Impacted Launches</Heading>
      {engineeringImpacts.map((impact) => (
        <Stack key={impact.launchId} space="space.075">
          <Inline space="space.100" alignBlock="center">
            <Text>
              Launch: {impact.launchName}
              {impact.releaseDate ? ` (Release: ${impact.releaseDate})` : ''}
            </Text>
            <Lozenge
              appearance={impact.customerFacing ? 'inprogress' : 'default'}
            >
              {impact.customerFacing ? 'Customer-facing' : 'Internal'}
            </Lozenge>
          </Inline>
          <Text>
            Departments:{' '}
            {Array.isArray(impact.departments) &&
            impact.departments.length > 0
              ? impact.departments.join(', ')
              : 'None'}
          </Text>
          <Text>Classification source: {impact.source ?? 'rule'}</Text>
        </Stack>
      ))}
    </Stack>
  );
}

function IssuePanelApp() {
  const context = useProductContext();
  const issueKey = context?.extension?.issue?.key ?? null;

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [data, setData] = useState(null);

  useEffect(() => {
    if (!context) {
      return;
    }
    if (!issueKey) {
      setLoading(false);
      setData(null);
      return;
    }

    let active = true;
    async function loadContext() {
      setLoading(true);
      setError(null);
      try {
        const result = await invoke('getIssueLaunchContext', { issueKey });
        if (active) {
          setData(result);
        }
      } catch (err) {
        if (active) {
          setError(err?.message || String(err));
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadContext();
    return () => {
      active = false;
    };
  }, [context, issueKey]);

  if (!context || loading) {
    return (
      <Stack space="space.100">
        <Spinner label="Loading Launch Control context..." />
        <Text>Loading Launch Control context...</Text>
      </Stack>
    );
  }

  if (error) {
    return (
      <SectionMessage
        appearance="error"
        title="Unable to load Launch Control context"
      >
        <Text>{error}</Text>
      </SectionMessage>
    );
  }

  if (!data || data.role === 'none') {
    return (
      <SectionMessage
        appearance="information"
        title="No Launch Control context"
      >
        <Text>
          {issueKey
            ? `${issueKey} is not linked to any tracked Launch or GTM readiness task.`
            : 'This issue is not linked to any tracked Launch or GTM readiness task.'}
        </Text>
      </SectionMessage>
    );
  }

  if (data.role === 'gtm-task') {
    return <GtmTaskView gtmTasks={data.gtmTasks ?? []} />;
  }

  return (
    <EngineeringIssueView
      engineeringImpacts={data.engineeringImpacts ?? []}
    />
  );
}

ForgeReconciler.render(
  <React.StrictMode>
    <IssuePanelApp />
  </React.StrictMode>
);
