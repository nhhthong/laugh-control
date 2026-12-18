#!/usr/bin/env bash
set -euo pipefail

REPO="nhhthong/laugh-control"

# Ensure required type/status labels exist
gh label create epic --color 5319e7 --description "Epic parent issue" --repo "$REPO" 2>/dev/null || true
gh label create feature --color 0e8a16 --description "New end-to-end behaviour" --repo "$REPO" 2>/dev/null || true
gh label create task --color 1d76db --description "Internal task" --repo "$REPO" 2>/dev/null || true
gh label create spike --color fbca04 --description "Investigation or spike" --repo "$REPO" 2>/dev/null || true
gh label create in-progress --color d93f0b --description "Currently being worked" --repo "$REPO" 2>/dev/null || true

# Create Epic issue
epic_url=$(gh issue create --repo "$REPO" --label epic --title "E0: Spike & Forge App Scaffold" --body "$(cat <<'EOF'
## Overview

Epic `e0-spike` (Milestone M0): initialize the Launch Control Forge app and run the E0 technical spikes (version triggers, `GTM` task creation, Confluence 401 check, JSM request lookup).

## Requirements
R0.1, R0.2, R0.4, R0.5, R0.6, R0.7
EOF
)")
epic=$(echo "$epic_url" | sed 's#.*/##')
echo "EPIC=$epic"

# T-1
t1_url=$(gh issue create --repo "$REPO" --label feature --title "Scaffold Forge app with minimal Rovo agent, global page, and version trigger" --body "$(cat <<EOF
## Parent
Part of #$epic (\`e0-spike\`)

## What to build
Initialize the Launch Control Forge app with \`app.rovo\` metadata, \`jira:globalPage\`, version triggers (\`created:version\`, \`updated:version\`, \`released:version\`) that ignore \`selfGenerated = true\` and filter by configured \`projectKey\`, a minimal \`rovo:agent\` + \`rovo:action\`, and no licensing block.

## Requirements
R0.1, R0.2, R0.4, R0.5, R0.6, R0.7

## New infrastructure
Jira Cloud, Rovo

## Files
package.json, manifest.yml, src/index.js, src/triggers/version.js, src/rovo/actions.js, src/ui/global-page.jsx, test/smoke.test.js

## Proof
\`npm test\` passes (manifest structure, \`selfGenerated\` event filter, Rovo action smoke check)

## Acceptance criteria
- [ ] \`manifest.yml\` declares \`jira:globalPage\`, version triggers, \`rovo:agent\`, \`rovo:action\`, \`app.rovo\`, and required Jira/storage scopes without \`licensing\`
- [ ] Version trigger handler ignores \`selfGenerated === true\` and projects outside Settings
- [ ] Minimal Rovo action returns structured status without calling Rovo from backend
- [ ] \`npm test\` runs and passes smoke checks for manifest, trigger filter, and Rovo action

## Blocked by
None (can start immediately)
EOF
)")
t1=$(echo "$t1_url" | sed 's#.*/##')
t1_db=$(gh api "repos/$REPO/issues/$t1" --jq .id)
gh api --method POST "repos/$REPO/issues/$epic/sub_issues" -F "sub_issue_id=$t1_db" >/dev/null 2>&1 || true
echo "T1=$t1"

# T-2
t2_url=$(gh issue create --repo "$REPO" --label spike --title "Add E0 spike runner for version triggers and GTM business task creation" --body "$(cat <<EOF
## Parent
Part of #$epic (\`e0-spike\`)

## What to build
Add an invocable Jira spike runner that creates a test issue in the business project (\`GTM\`) using app permissions and records incoming version trigger payloads (\`selfGenerated\`, latency), plus \`SPIKE-LC.md\` to log live deploy verification results.

## Requirements
none

## New infrastructure
none

## Files
src/spike/jira-spike.js, src/ui/global-page.jsx, test/jira-spike.test.js, SPIKE-LC.md

## Proof
\`npm test\` passes with mocked Jira API and trigger payload tests; \`SPIKE-LC.md\` checklist created

## Acceptance criteria
- [ ] Spike runner creates a test issue in \`GTM\` via Jira REST API \`asApp()\` and returns the created issue key
- [ ] Version trigger records \`eventType\`, \`versionId\`, \`selfGenerated\`, and timestamp for spike verification
- [ ] \`SPIKE-LC.md\` documents the 6-point E0 spike checklist
- [ ] \`npm test\` passes unit tests for GTM issue creation and trigger logging

## Blocked by
- #$t1
EOF
)")
t2=$(echo "$t2_url" | sed 's#.*/##')
t2_db=$(gh api "repos/$REPO/issues/$t2" --jq .id)
gh api --method POST "repos/$REPO/issues/$epic/sub_issues" -F "sub_issue_id=$t2_db" >/dev/null 2>&1 || true
gh api --method POST "repos/$REPO/issues/$t2/dependencies/blocked_by" -F "issue_id=$t1_db" >/dev/null 2>&1 || true
echo "T2=$t2"

# T-3
t3_url=$(gh issue create --repo "$REPO" --label spike --title "Add E0 Confluence 401 spike check" --body "$(cat <<EOF
## Parent
Part of #$epic (\`e0-spike\`)

## What to build
Add a Confluence spike check (with Confluence declared as an optional app in \`app.compatibility\` if supported) to test whether calling Confluence from the Jira app hits 401 \`scope does not match\`, returning structured diagnostics so \`O-2\` can be decided after deploy.

## Requirements
none

## New infrastructure
Confluence Cloud (optional app compatibility)

## Files
manifest.yml, src/spike/confluence-spike.js, test/confluence-spike.test.js

## Proof
\`npm test\` passes covering 200 success and 401 fallback handling

## Acceptance criteria
- [ ] Spike runner attempts a Confluence space/page check \`asApp()\` and captures HTTP status (\`200\` vs \`401\`)
- [ ] Handles \`401\` or missing Confluence gracefully without crashing the app
- [ ] \`npm test\` passes tests for both success and 401/unavailable responses

## Blocked by
- #$t1
EOF
)")
t3=$(echo "$t3_url" | sed 's#.*/##')
t3_db=$(gh api "repos/$REPO/issues/$t3" --jq .id)
gh api --method POST "repos/$REPO/issues/$epic/sub_issues" -F "sub_issue_id=$t3_db" >/dev/null 2>&1 || true
gh api --method POST "repos/$REPO/issues/$t3/dependencies/blocked_by" -F "issue_id=$t1_db" >/dev/null 2>&1 || true
echo "T3=$t3"

# T-4
t4_url=$(gh issue create --repo "$REPO" --label spike --title "Add E0 JSM request lookup spike check" --body "$(cat <<EOF
## Parent
Part of #$epic (\`e0-spike\`)

## What to build
Add a JSM spike check that reads JSM requests linked to an issue in a version and degrades gracefully when JSM is not installed on the site, providing evidence to settle \`O-3\` after deploy.

## Requirements
none

## New infrastructure
Jira Service Management (JSM)

## Files
manifest.yml, src/spike/jsm-spike.js, test/jsm-spike.test.js

## Proof
\`npm test\` passes covering linked JSM request parsing and graceful fallback when JSM is absent

## Acceptance criteria
- [ ] Spike runner queries linked JSM requests for a given issue key and normalizes customer/org fields
- [ ] Returns a clean \`unavailable\` status when JSM is absent or lacks permissions (satisfies \`R0.7\`)
- [ ] \`npm test\` passes tests for linked request parsing and JSM-absent fallback

## Blocked by
- #$t1
EOF
)")
t4=$(echo "$t4_url" | sed 's#.*/##')
t4_db=$(gh api "repos/$REPO/issues/$t4" --jq .id)
gh api --method POST "repos/$REPO/issues/$epic/sub_issues" -F "sub_issue_id=$t4_db" >/dev/null 2>&1 || true
gh api --method POST "repos/$REPO/issues/$t4/dependencies/blocked_by" -F "issue_id=$t1_db" >/dev/null 2>&1 || true
echo "T4=$t4"
