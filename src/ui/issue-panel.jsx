import React, { useEffect, useState } from 'react';
import ForgeReconciler, {
  Box,
  Heading,
  Inline,
  Lozenge,
  SectionMessage,
  Spinner,
  Stack,
  Tag,
  TagGroup,
  Text,
  useProductContext,
  xcss,
} from '@forge/react';
import { invoke } from '@forge/bridge';

const panelCardStyle = xcss({
  backgroundColor: 'elevation.surface.raised',
  borderColor: 'color.border',
  borderStyle: 'solid',
  borderWidth: 'border.width',
  borderRadius: 'radius.large',
  padding: 'space.150',
});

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
      {gtmTasks.map((task) => {
        const sources = Array.isArray(task.sourceIssueKeys)
          ? task.sourceIssueKeys
          : [];
        return (
          <Box
            key={`${task.launchId}-${task.department}-${task.taskType}`}
            xcss={panelCardStyle}
          >
            <Stack space="space.100">
              <Inline spread="space-between" alignBlock="center">
                <Text weight="semibold">{task.launchName}</Text>
                <Lozenge appearance={statusToAppearance(task.status)}>
                  {task.status}
                </Lozenge>
              </Inline>
              {task.releaseDate && (
                <Text color="color.text.subtle">
                  {`Target release: ${task.releaseDate}`}
                </Text>
              )}
              <Inline space="space.100" alignBlock="center">
                <Tag text={task.department} color="purpleLight" />
                <Text>{task.taskType}</Text>
              </Inline>
              {sources.length > 0 && (
                <Inline space="space.075" alignBlock="center">
                  <Text color="color.text.subtle">Sources:</Text>
                  <TagGroup>
                    {sources.map((key) => (
                      <Tag key={key} text={key} color="blueLight" />
                    ))}
                  </TagGroup>
                </Inline>
              )}
            </Stack>
          </Box>
        );
      })}
    </Stack>
  );
}

function EngineeringIssueView({ engineeringImpacts }) {
  return (
    <Stack space="space.150">
      <Heading as="h3">Impacted Launches</Heading>
      {engineeringImpacts.map((impact) => {
        const depts = Array.isArray(impact.departments)
          ? impact.departments
          : [];
        return (
          <Box key={impact.launchId} xcss={panelCardStyle}>
            <Stack space="space.100">
              <Inline spread="space-between" alignBlock="center">
                <Text weight="semibold">{impact.launchName}</Text>
                <Lozenge
                  appearance={impact.customerFacing ? 'success' : 'default'}
                >
                  {impact.customerFacing ? 'Customer-facing' : 'Internal'}
                </Lozenge>
              </Inline>
              {impact.releaseDate && (
                <Text color="color.text.subtle">
                  {`Target release: ${impact.releaseDate}`}
                </Text>
              )}
              {depts.length > 0 && (
                <TagGroup>
                  {depts.map((dept) => (
                    <Tag key={dept} text={dept} color="blueLight" />
                  ))}
                </TagGroup>
              )}
              <Text color="color.text.subtle">
                {`Classified by: ${impact.source ?? 'rule'}`}
              </Text>
            </Stack>
          </Box>
        );
      })}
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
