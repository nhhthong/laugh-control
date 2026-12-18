#!/usr/bin/env bash
set -euo pipefail

REPO="nhhthong/laugh-control"

epic_url=$(gh issue create --repo "$REPO" --label epic --title "E6: Rovo Agent Launch Copilot (F6)" --body "$(cat <<'EOF'
## Overview

Epic `e6-rovo-agent` (Milestone M2, Codegeist Best Agents bonus): implement all 4 Rovo actions (`get-launch-status`, `list-missing-readiness`, `create-missing-gtm-tasks`, `save-asset-draft`) and ground `Launch Copilot` (`rovo:agent`) prompt & conversation starters.

## Requirements
R4.1, R4.2
EOF
)")
epic=$(echo "$epic_url" | sed 's#.*/##')
echo "EPIC=$epic"

# T-15
t15_url=$(gh issue create --repo "$REPO" --label feature --title "Rovo actions for launch status, missing items, task creation, and asset draft saving (F6)" --body "$(cat <<EOF
## Parent
Part of #$epic (\`e6-rovo-agent\`)

## What to build
Implement all 4 Rovo actions (\`F6\`, \`R4.2\`) in \`src/rovo/actions.js\`, \`src/index.js\`, and \`manifest.yml\`: \`get-launch-status\` (real readiness scores from \`getLaunchReadiness\`/\`getReadinessBoard\`), \`list-missing-readiness\` (incomplete \`ReadinessItem\`s filterable by \`department\`), \`create-missing-gtm-tasks\` (\`createMissingGtmTasks\`), and \`save-asset-draft\` (\`updateAssetContent\`).

## Requirements
R4.2

## New infrastructure
none

## Files
manifest.yml, src/rovo/actions.js, src/index.js, test/rovo-actions.test.js

## Proof
\`npm test && forge lint\` passes covering all 4 Rovo actions, launch resolution, and \`manifest.yml\` bindings

## Acceptance criteria
- [ ] \`get-launch-status\` resolves launch by \`launchId\` or \`projectKey\`/\`versionName\` (or returns board summary) with real readiness scores
- [ ] \`list-missing-readiness\` returns incomplete \`ReadinessItem\`s (optionally filtered by \`department\`)
- [ ] \`create-missing-gtm-tasks\` and \`save-asset-draft\` execute idempotent task creation and draft saving
- [ ] All 4 \`action\` modules declared in \`manifest.yml\` and exported from \`src/index.js\`
- [ ] \`npm test\` and \`forge lint\` pass

## Blocked by
None (can start immediately)
EOF
)")
t15=$(echo "$t15_url" | sed 's#.*/##')
t15_db=$(gh api "repos/$REPO/issues/$t15" --jq .id)
gh api --method POST "repos/$REPO/issues/$epic/sub_issues" -F "sub_issue_id=$t15_db" >/dev/null 2>&1 || true
echo "T15=$t15"

# T-16
t16_url=$(gh issue create --repo "$REPO" --label feature --title "Launch Copilot Rovo agent prompt and conversation grounding (F6)" --body "$(cat <<EOF
## Parent
Part of #$epic (\`e6-rovo-agent\`)

## What to build
Update \`launch-copilot-agent\` in \`manifest.yml\` with a structured \`prompt\` covering support/sales/marketing/docs/legal readiness queries, missing item checks, GTM task creation, and role-based launch drafting (citing source issue keys, never auto-sending), plus \`conversationStarters\` and all 4 \`actions\`.

## Requirements
R4.1

## New infrastructure
none

## Files
manifest.yml, test/rovo-agent.test.js

## Proof
\`npm test && forge lint\` passes verifying \`rovo:agent\` prompt, all 4 action bindings, and \`conversationStarters\`

## Acceptance criteria
- [ ] \`launch-copilot-agent\` references all 4 actions (\`get-launch-status\`, \`list-missing-readiness\`, \`create-missing-gtm-tasks\`, \`save-asset-draft\`)
- [ ] \`prompt\` and \`conversationStarters\` cover readiness queries, missing items, task creation, and asset drafting
- [ ] \`npm test\` and \`forge lint\` pass with 0 errors and 0 warnings

## Blocked by
- #$t15
EOF
)")
t16=$(echo "$t16_url" | sed 's#.*/##')
t16_db=$(gh api "repos/$REPO/issues/$t16" --jq .id)
gh api --method POST "repos/$REPO/issues/$epic/sub_issues" -F "sub_issue_id=$t16_db" >/dev/null 2>&1 || true
gh api --method POST "repos/$REPO/issues/$t16/dependencies/blocked_by" -F "issue_id=$t15_db" >/dev/null 2>&1 || true
echo "T16=$t16"
