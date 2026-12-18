# T-12: jira:issuePanel for GTM tasks and engineering source issues (E4)

**Type:** feature
**Parent:** e4-ui
**Tracker:** #21
**Requirements:** R2.3
**Blocked by:** T-11
**Status:** ready
**New infrastructure:** jira:issuePanel
**Files:** manifest.yml, src/readiness/issue-context.js, src/index.js, src/ui/issue-panel.jsx, test/issue-panel.test.js
**Proof:** `npm test && forge lint` passes covering `jira:issuePanel` manifest declaration, GTM task context, engineering issue impact context, and empty state
**Step:**
**Base:**
**Baseline:**

**What to build:** Declare `jira:issuePanel` in `manifest.yml` (`src/ui/issue-panel.jsx`) and implement `getIssueLaunchContext` resolver so opening a `GTM` task shows its Launch, department, and readiness status, while opening an engineering issue shows which Launches and departments it affects, with loading, empty, and error states.

- [ ] `manifest.yml` declares `jira:issuePanel` wired to `issue-panel-resource` and `issue-panel-resolver`
- [ ] `getIssueLaunchContext` identifies `GTM` tasks (matching `ReadinessItem.gtmIssueKey`) and engineering issues (matching `ImpactItem.issueKey`)
- [ ] `src/ui/issue-panel.jsx` renders loading, error, empty, GTM-task, and engineering-issue views cleanly
- [ ] `npm test` and `forge lint` pass

## Test plan (added by /dev:implement-ticket)

## Result
