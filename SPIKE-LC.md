# Launch Control E0 Spike Verification (`SPIKE-LC.md`)

Live deploy verification checklist for Milestone M0 / Epic `e0-spike` on dev site `one-atlas-hlkp` (`D-2`).

## 6-Point Spike Checklist

| # | Check | Runner / Entry Point | Status | Live Observation / Latency / Error |
|---|---|---|---|---|
| 1 | Version triggers (`avi:jira:created:version`, `avi:jira:updated:version`, `avi:jira:released:version`): delivery, latency, and `selfGenerated` flag accuracy | `versionTrigger` -> `recordVersionSpikeEvent` (`getVersionSpikeLog` resolver) | READY_NO_EVENTS_YET | `getVersionSpikeLog` returned `[]` (no version updated/released on `one-atlas-hlkp` during E2E check). |
| 2 | Create test issue in business project (`GTM`) using app permissions (`asApp().requestJira('/rest/api/3/issue')`) | `createGtmSpikeTask` (`runGtmSpike` resolver) | NEEDS_GTM_PROJECT | Returned `400`: `"The target project doesn't exist or you don't have permission to create issues in it."` (`GTM` project not created on `one-atlas-hlkp` yet). |
| 3 | Call Confluence from Jira app with Confluence as optional app: verify whether HTTP 401 occurs (Atlassian thread 104572) | Confluence spike runner (`runConfluenceSpike` resolver) | FAILED_401 (`D-4`) | Live result: `status: "scope_mismatch_401"`, `httpStatus: 401`, `"Unauthorized; scope does not match"`. Per M0 rule, drop F7 and keep Markdown export. |
| 4 | Read JSM request linked to an issue in the target version | JSM spike runner (`runJsmSpike` resolver) | NEEDS_JSM_ISSUE | Returned `unavailable`: `"Issue does not exist or you do not have permission to see it."` (`GTM-1` does not exist yet). |
| 5 | Forge LLM `chat()` structured JSON classification | N/A | SKIPPED (`D-1`) | _Forge LLM disabled per `D-1`: deterministic rules for F2, templates for F5, Rovo Chat for F6._ |
| 6 | Rovo agent (`Launch Copilot`) appears in Rovo Chat and invokes `get-launch-status` action | `rovo:agent` (`Launch Copilot`) -> `getLaunchStatus` | PASS | `Launch Copilot` appeared in Rovo Chat on `one-atlas-hlkp`, invoked `getLaunchStatus`, and returned `"Launch Control scaffold ready."` (`0%`). |

## How to Verify After `forge deploy` / `forge install`

1. **Version triggers (#1):**
   - In Jira on `one-atlas-hlkp`, update a version's release date and click **Release**.
   - Check `forge logs` and invoke `getVersionSpikeLog` to inspect `{ eventType, versionId, projectKey, selfGenerated, receivedAt }`.
2. **GTM issue creation (#2):**
   - Invoke resolver `runGtmSpike` (defaults to `projectKey: 'GTM'`, `issuetype: 'Task'`).
   - Confirm `{ ok: true, issueKey: 'GTM-...', status: 201 }` and verify the issue in project `GTM`.
3. **Confluence (#3) & JSM (#4):**
   - Run the Confluence and JSM spike checks and record HTTP status / payload shapes above.
4. **Rovo Chat (#6):**
   - Open Rovo Chat, select **Launch Copilot**, and ask for launch status of a version.

## Scope Decisions (To Complete After Live Spike)

- **F7 (Confluence Release Notes):** **DROPPED (`D-4`)** — live spike hit `401 Unauthorized; scope does not match`. Export Markdown instead.
- **F8 / F9 (JSM Affected Customers & Post-Launch Watch):** _Pending test with an existing JSM issue (`O-3`)._
