# T-12: jira:issuePanel for GTM tasks and engineering source issues (E4)

**Type:** feature
**Parent:** e4-ui
**Tracker:** #21
**Requirements:** R2.3
**Blocked by:** T-11
**Status:** done
**New infrastructure:** jira:issuePanel
**Files:** manifest.yml, src/readiness/issue-context.js, src/index.js, src/ui/issue-panel.jsx, test/issue-panel.test.js
**Proof:** `npm test && forge lint` passes covering `jira:issuePanel` manifest declaration, GTM task context, engineering issue impact context, and empty state
**Step:** deliver
**Base:** 4df0031b4d4233b50619897717e9b316f9512f1f
**Baseline:** 57/57 tests pass; forge lint clean

**What to build:** Declare `jira:issuePanel` in `manifest.yml` (`src/ui/issue-panel.jsx`) and implement `getIssueLaunchContext` resolver so opening a `GTM` task shows its Launch, department, and readiness status, while opening an engineering issue shows which Launches and departments it affects, with loading, empty, and error states.

- [x] `manifest.yml` declares `jira:issuePanel` wired to `issue-panel-resource` and `global-page-resolver`
- [x] `getIssueLaunchContext` identifies `GTM` tasks (matching `ReadinessItem.gtmIssueKey`) and engineering issues (matching `ImpactItem.issueKey`)
- [x] `src/ui/issue-panel.jsx` renders loading, error, empty, GTM-task, and engineering-issue views cleanly
- [x] `npm test` and `forge lint` pass

## Test plan (added by /dev:implement-ticket)
- `test/issue-panel.test.js` verifies `manifest.yml` `jira:issuePanel` and `issue-panel-resource` declarations.
- `test/issue-panel.test.js` verifies `getIssueLaunchContext` for GTM task (`role: 'gtm-task'`), engineering source issue (`role: 'engineering-issue'`), untracked issue (`role: 'none'`), and empty/null `issueKey` rejection.
- `test/issue-panel.test.js` verifies `resolverHandler` / `issuePanelResolverHandler` invocation with `payload.issueKey` and `context.extension.issue.key` fallback.
- `forge lint` validates `manifest.yml` and `src/ui/issue-panel.jsx` Forge UI Kit usage.

## Result
- Added `src/readiness/issue-context.js` (`getIssueLaunchContext`), wired `getIssueLaunchContext` and `issuePanelResolverHandler` in `src/index.js`, declared `jira:issuePanel` (`launch-control-issue-panel`) and `issue-panel-resource` in `manifest.yml`, created `src/ui/issue-panel.jsx`, and added `test/issue-panel.test.js`.
- `npm test && forge lint` passed: 62/62 tests pass, 0 lint issues.
