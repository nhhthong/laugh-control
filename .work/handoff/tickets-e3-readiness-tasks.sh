#!/usr/bin/env bash
set -euo pipefail

REPO="nhhthong/laugh-control"

epic_url=$(gh issue create --repo "$REPO" --label epic --title "E3: Readiness Scoring (F3) & GTM Tasks (F4)" --body "$(cat <<'EOF'
## Overview

Epic `e3-readiness-tasks` (Milestone M1): implement per-department readiness scoring & color coding (`F3`) and idempotent GTM business task creation + status sync (`F4`).

## Requirements
R2.1, R2.2
EOF
)")
epic=$(echo "$epic_url" | sed 's#.*/##')
echo "EPIC=$epic"

# T-9
t9_url=$(gh issue create --repo "$REPO" --label feature --title "Readiness checklist initialization, score calculation, and color coding (F3)" --body "$(cat <<EOF
## Parent
Part of #$epic (\`e3-readiness-tasks\`)

## What to build
Implement readiness scoring (\`F3\`): initialize/sync required \`ReadinessItem\` entries per affected department using \`ImpactItem\`s and \`Settings.checklistByDepartment\`, compute per-department and overall readiness scores (\`done / required\`), assign color coding (\`green\`, \`yellow\`, \`red\`) from \`tMinusDays\` and \`Settings.thresholds\`, and expose \`getLaunchReadiness\` resolver + Readiness summary in \`global-page.jsx\`.

## Requirements
R2.1

## New infrastructure
none

## Files
src/readiness/score.js, src/index.js, src/ui/global-page.jsx, test/readiness.test.js

## Proof
\`npm test && forge lint\` passes covering score calculation, color thresholds, and \`getLaunchReadiness\` resolver

## Acceptance criteria
- [ ] \`syncReadinessChecklist\` creates required \`ReadinessItem\`s for affected departments without duplicating existing items
- [ ] \`computeReadinessSummary\` returns per-department scores, overall score (0–100%), and \`green\`/\`yellow\`/\`red\` color status
- [ ] \`getLaunchReadiness\` resolver wired in \`src/index.js\` and displayed in \`global-page.jsx\`
- [ ] \`npm test\` and \`forge lint\` pass

## Blocked by
None (can start immediately)
EOF
)")
t9=$(echo "$t9_url" | sed 's#.*/##')
t9_db=$(gh api "repos/$REPO/issues/$t9" --jq .id)
gh api --method POST "repos/$REPO/issues/$epic/sub_issues" -F "sub_issue_id=$t9_db" >/dev/null 2>&1 || true
echo "T9=$t9"

# T-10
t10_url=$(gh issue create --repo "$REPO" --label feature --title "Idempotent GTM business task creation, issue links, and status sync (F4)" --body "$(cat <<EOF
## Parent
Part of #$epic (\`e3-readiness-tasks\`)

## What to build
Implement idempotent GTM task creation and status sync (\`F4\`): create Jira tasks in \`Settings.gtmProjectKey\` for \`ReadinessItem\`s without \`gtmIssueKey\`, link them to customer-facing source issues, never duplicate on re-run, sync \`ReadinessItem.status\` from Jira task status (\`todo\`/\`in-progress\`/\`done\`), and expose \`createGtmTasks\` + \`syncGtmTasks\` resolvers & UI buttons in \`global-page.jsx\`.

## Requirements
R2.2

## New infrastructure
none

## Files
src/readiness/tasks.js, src/index.js, src/ui/global-page.jsx, test/tasks.test.js

## Proof
\`npm test && forge lint\` passes covering idempotent task creation, issue linking, and Jira status sync

## Acceptance criteria
- [ ] \`createMissingGtmTasks\` creates Jira tasks only for \`ReadinessItem\`s lacking \`gtmIssueKey\` and links source issues
- [ ] Re-running \`createMissingGtmTasks\` is idempotent (0 duplicate tasks created)
- [ ] \`syncGtmTaskStatuses\` fetches Jira task statuses and updates \`ReadinessItem.status\` (\`todo\`, \`in-progress\`, \`done\`)
- [ ] \`createGtmTasks\` and \`syncGtmTasks\` resolvers wired in \`src/index.js\` and \`global-page.jsx\`
- [ ] \`npm test\` and \`forge lint\` pass

## Blocked by
- #$t9
EOF
)")
t10=$(echo "$t10_url" | sed 's#.*/##')
t10_db=$(gh api "repos/$REPO/issues/$t10" --jq .id)
gh api --method POST "repos/$REPO/issues/$epic/sub_issues" -F "sub_issue_id=$t10_db" >/dev/null 2>&1 || true
gh api --method POST "repos/$REPO/issues/$t10/dependencies/blocked_by" -F "issue_id=$t9_db" >/dev/null 2>&1 || true
echo "T10=$t10"
