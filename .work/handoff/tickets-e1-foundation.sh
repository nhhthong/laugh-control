#!/usr/bin/env bash
set -euo pipefail

REPO="nhhthong/laugh-control"

epic_url=$(gh issue create --repo "$REPO" --label epic --title "E1: Foundation, @forge/kvs & Settings (F11)" --body "$(cat <<'EOF'
## Overview

Epic `e1-foundation` (Milestone M1): migrate storage to `@forge/kvs`, implement Settings (`F11`) with `D-3` defaults, and build domain repositories for `Launch`, `ImpactItem`, `ReadinessItem`, and `Asset`.

## Requirements
R1.4
EOF
)")
epic=$(echo "$epic_url" | sed 's#.*/##')
echo "EPIC=$epic"

# T-5
t5_url=$(gh issue create --repo "$REPO" --label feature --title "Settings storage with @forge/kvs and Settings UI panel" --body "$(cat <<EOF
## Parent
Part of #$epic (\`e1-foundation\`)

## What to build
Implement \`Settings\` persistence using \`@forge/kvs\` (replacing deprecated \`@forge/api\` \`storage\` in \`src/index.js\` and \`src/spike/jira-spike.js\`), with validated defaults (\`gtmProjectKey: 'GTM'\`, 5 default departments per \`D-3\`, \`lookaheadDays: 14\`, day thresholds, and default checklist items), plus \`getSettings\` / \`saveSettings\` resolvers and a Settings form in \`global-page.jsx\`.

## Requirements
R1.4

## New infrastructure
@forge/kvs

## Files
package.json, package-lock.json, src/storage/settings.js, src/spike/jira-spike.js, src/index.js, src/ui/global-page.jsx, test/settings.test.js

## Proof
\`npm test && forge lint\` passes with 0 errors and 0 \`deprecated-api-storage\` warnings

## Acceptance criteria
- [ ] \`@forge/kvs\` installed and used for Settings and spike log storage (0 \`deprecated-api-storage\` warnings in \`forge lint\`)
- [ ] \`getSettings\` returns defaults (\`support\`, \`sales\`, \`marketing\`, \`docs\`, \`legal\` per \`D-3\`) when unconfigured
- [ ] \`saveSettings\` validates and persists \`watchedProjects\`, \`gtmProjectKey\`, \`departments\`, \`checklistByDepartment\`, \`lookaheadDays\`, and \`thresholds\`
- [ ] \`global-page.jsx\` exposes \`getSettings\` / \`saveSettings\` UI controls wired to resolvers
- [ ] \`npm test\` and \`forge lint\` pass

## Blocked by
None (can start immediately)
EOF
)")
t5=$(echo "$t5_url" | sed 's#.*/##')
t5_db=$(gh api "repos/$REPO/issues/$t5" --jq .id)
gh api --method POST "repos/$REPO/issues/$epic/sub_issues" -F "sub_issue_id=$t5_db" >/dev/null 2>&1 || true
echo "T5=$t5"

# T-6
t6_url=$(gh issue create --repo "$REPO" --label task --title "Domain repositories for Launch, ImpactItem, ReadinessItem, and Asset" --body "$(cat <<EOF
## Parent
Part of #$epic (\`e1-foundation\`)

## What to build
Implement \`@forge/kvs\` repositories for \`Launch\`, \`ImpactItem\`, \`ReadinessItem\`, and \`Asset\` (matching Spec §2.5 fields), supporting idempotent upserts and listing by \`launchId\` so \`e2-radar-impact\`, \`e3-readiness-tasks\`, and \`e5-assets\` have a clean persistence boundary.

## Requirements
none

## New infrastructure
none

## Files
src/storage/entities.js, test/entities.test.js

## Proof
\`npm test\` passes covering CRUD, idempotent upserts, and per-launch queries

## Acceptance criteria
- [ ] \`Launch\` repository supports \`upsertLaunch\`, \`getLaunch\`, and \`listLaunches\` with \`versionId\`, \`projectKey\`, \`name\`, \`releaseDate\`, \`status\`, and \`lastScannedAt\`
- [ ] \`ImpactItem\`, \`ReadinessItem\`, and \`Asset\` repositories support idempotent upsert and \`listByLaunch(launchId)\`
- [ ] \`npm test\` passes unit tests for all 4 repositories using an in-memory KVS mock

## Blocked by
- #$t5
EOF
)")
t6=$(echo "$t6_url" | sed 's#.*/##')
t6_db=$(gh api "repos/$REPO/issues/$t6" --jq .id)
gh api --method POST "repos/$REPO/issues/$epic/sub_issues" -F "sub_issue_id=$t6_db" >/dev/null 2>&1 || true
gh api --method POST "repos/$REPO/issues/$t6/dependencies/blocked_by" -F "issue_id=$t5_db" >/dev/null 2>&1 || true
echo "T6=$t6"
