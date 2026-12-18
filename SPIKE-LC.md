# Launch Control E0 Spike Verification (`SPIKE-LC.md`)

Live deploy verification checklist for Milestone M0 / Epic `e0-spike` on dev site `one-atlas-hlkp` (`D-2`).

## 6-Point Spike Checklist

| # | Check | Runner / Entry Point | Status | Live Observation / Latency / Error |
|---|---|---|---|---|
| 1 | Version triggers (`avi:jira:created:version`, `avi:jira:updated:version`, `avi:jira:released:version`): delivery, latency, and `selfGenerated` flag accuracy | `versionTrigger` -> `recordVersionSpikeEvent` (`getVersionSpikeLog` resolver) | PENDING_DEPLOY | _Edit a version date and click Release; record `eventType`, `versionId`, `selfGenerated`, and delivery latency._ |
| 2 | Create test issue in business project (`GTM`) using app permissions (`asApp().requestJira('/rest/api/3/issue')`) | `createGtmSpikeTask` (`runGtmSpike` resolver) | PENDING_DEPLOY | _Invoke `runGtmSpike`; record returned `issueKey` and HTTP status._ |
| 3 | Call Confluence from Jira app with Confluence as optional app: verify whether HTTP 401 occurs (Atlassian thread 104572) | Confluence spike runner (`#4`) | PENDING_DEPLOY | _Record HTTP status; if 401, drop F7 and keep Markdown export._ |
| 4 | Read JSM request linked to an issue in the target version | JSM spike runner (`#5`) | PENDING_DEPLOY | _Record whether linked JSM requests are readable; if blocked, drop F8 and F9._ |
| 5 | Forge LLM `chat()` structured JSON classification | N/A | SKIPPED (`D-1`) | _Forge LLM disabled per `D-1`: deterministic rules for F2, templates for F5, Rovo Chat for F6._ |
| 6 | Rovo agent (`Launch Copilot`) appears in Rovo Chat and invokes `get-launch-status` action | `rovo:agent` (`Launch Copilot`) -> `getLaunchStatus` | PENDING_DEPLOY | _Ask Launch Copilot in Rovo Chat and verify action invocation._ |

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

- **F7 (Confluence Release Notes):** _TBD after #3 (keep if 200 OK; drop and export Markdown if 401)._
- **F8 / F9 (JSM Affected Customers & Post-Launch Watch):** _TBD after #4 (keep if JSM request lookup succeeds; drop if blocked)._
