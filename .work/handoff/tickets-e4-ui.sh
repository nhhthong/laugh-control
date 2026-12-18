#!/usr/bin/env bash
set -euo pipefail

REPO="nhhthong/laugh-control"

epic_url=$(gh issue create --repo "$REPO" --label epic --title "E4: Global Readiness Board & Issue Panel UI" --body "$(cat <<'EOF'
## Overview

Epic `e4-ui` (Milestone M2): implement the multi-launch Readiness Board & Launch Detail workspace (`jira:globalPage`) and `jira:issuePanel` for GTM tasks and engineering issues, with loading/empty/error states.

## Requirements
R2.3
EOF
)")
epic=$(echo "$epic_url" | sed 's#.*/##')
echo "EPIC=$epic"

# T-11
t11_url=$(gh issue create --repo "$REPO" --label feature --title "Readiness Board global page with multi-launch matrix and states (F3, E4)" --body "$(cat <<EOF
## Parent
Part of #$epic (\`e4-ui\`)

## What to build
Add \`getReadinessBoard\` resolver aggregating all tracked \`Launch\`es with per-department readiness scores, \`T-minus\` countdowns, and \`green\`/\`yellow\`/\`red\` color statuses, and upgrade \`src/ui/global-page.jsx\` into a Launch Control workspace with a Readiness Board overview, Launch Detail view, Settings, and explicit loading/empty/error states (\`Spinner\`, \`SectionMessage\`, \`Lozenge\`).

## Requirements
R2.3

## New infrastructure
none

## Files
src/readiness/board.js, src/index.js, src/ui/global-page.jsx, test/board.test.js

## Proof
\`npm test && forge lint\` passes covering multi-launch board aggregation and empty/error/loading states

## Acceptance criteria
- [ ] \`getReadinessBoard\` returns \`{ launches, departments }\` with per-department scores and \`green\`/\`yellow\`/\`red\` statuses for every tracked launch
- [ ] \`global-page.jsx\` renders the Readiness Board with \`T-minus\`, per-department color lozenges, loading spinner, empty state, and error banner
- [ ] Launch Detail view supports selecting any launch from the board to inspect/toggle Impact and create/sync GTM tasks
- [ ] \`npm test\` and \`forge lint\` pass

## Blocked by
None (can start immediately)
EOF
)")
t11=$(echo "$t11_url" | sed 's#.*/##')
t11_db=$(gh api "repos/$REPO/issues/$t11" --jq .id)
gh api --method POST "repos/$REPO/issues/$epic/sub_issues" -F "sub_issue_id=$t11_db" >/dev/null 2>&1 || true
echo "T11=$t11"

# T-12
t12_url=$(gh issue create --repo "$REPO" --label feature --title "jira:issuePanel for GTM tasks and engineering source issues (E4)" --body "$(cat <<EOF
## Parent
Part of #$epic (\`e4-ui\`)

## What to build
Declare \`jira:issuePanel\` in \`manifest.yml\` (\`src/ui/issue-panel.jsx\`) and implement \`getIssueLaunchContext\` resolver so opening a \`GTM\` task shows its Launch, department, and readiness status, while opening an engineering issue shows which Launches and departments it affects, with loading, empty, and error states.

## Requirements
R2.3

## New infrastructure
jira:issuePanel

## Files
manifest.yml, src/readiness/issue-context.js, src/index.js, src/ui/issue-panel.jsx, test/issue-panel.test.js

## Proof
\`npm test && forge lint\` passes covering \`jira:issuePanel\` manifest declaration, GTM task context, engineering issue impact context, and empty state

## Acceptance criteria
- [ ] \`manifest.yml\` declares \`jira:issuePanel\` wired to \`issue-panel-resource\` and \`issue-panel-resolver\`
- [ ] \`getIssueLaunchContext\` identifies \`GTM\` tasks (matching \`ReadinessItem.gtmIssueKey\`) and engineering issues (matching \`ImpactItem.issueKey\`)
- [ ] \`src/ui/issue-panel.jsx\` renders loading, error, empty, GTM-task, and engineering-issue views cleanly
- [ ] \`npm test\` and \`forge lint\` pass

## Blocked by
- #$t11
EOF
)")
t12=$(echo "$t12_url" | sed 's#.*/##')
t12_db=$(gh api "repos/$REPO/issues/$t12" --jq .id)
gh api --method POST "repos/$REPO/issues/$epic/sub_issues" -F "sub_issue_id=$t12_db" >/dev/null 2>&1 || true
gh api --method POST "repos/$REPO/issues/$t12/dependencies/blocked_by" -F "issue_id=$t11_db" >/dev/null 2>&1 || true
echo "T12=$t12"
