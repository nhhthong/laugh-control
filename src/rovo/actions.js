/**
 * Minimal Rovo action handler returning structured launch status.
 * Does not call Rovo from the backend.
 *
 * @param {{ projectKey?: string, versionName?: string }} [payload]
 */
export async function handleGetLaunchStatus(payload = {}) {
  const projectKey = payload?.projectKey ?? null;
  const versionName = payload?.versionName ?? null;

  return {
    status: 'ok',
    projectKey,
    versionName,
    readinessScore: 0,
    missingDepartments: [],
    message: 'Launch Control scaffold ready.',
  };
}
