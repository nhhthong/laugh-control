#!/usr/bin/env bash
set -euo pipefail

REPO="nhhthong/laugh-control"

epic_url=$(gh issue create --repo "$REPO" --label epic --title "E8: Idempotent Demo Data Seed & Reset (F10)" --body "$(cat <<'EOF'
## Overview

Epic `e8-demo-data` (Milestone M3): implement idempotent `Seed Demo Data` and `Reset Demo Data` (`lc-demo` label) service + UI controls so any site (including judge sites) can populate and reset a full Launch Control demo in one click.

## Requirements
R6.1
EOF
)")
epic=$(echo "$epic_url" | sed 's#.*/##')
echo "EPIC=$epic"

# T-17
t17_url=$(gh issue create --repo "$REPO" --label feature --title "Idempotent demo data seeder and reset service (F10)" --body "$(cat <<EOF
## Parent
Part of #$epic (\`e8-demo-data\`)

## What to build
Implement \`seedDemoData\` and \`resetDemoData\` in \`src/demo/seeder.js\` (\`F10\`, \`R6.1\`): idempotently create 2 demo Jira versions (\`v2.4.0\` at T+5d, \`v2.5.0\` at T+12d) and \`lc-demo\`-labeled engineering issues covering \`customer-facing\`, \`pricing\`, \`breaking-change\`, and \`privacy\` labels, populate Launch Control KVS state (\`Launch\`, \`ImpactItem\`, \`ReadinessItem\`, \`Asset\`), and cleanly remove all \`lc-demo\` issues and demo records on reset without error on repeat runs. Wire \`seedDemoData\` and \`resetDemoData\` resolvers in \`src/index.js\`.

## Requirements
R6.1

## New infrastructure
none

## Files
src/demo/seeder.js, src/index.js, test/demo-seeder.test.js

## Proof
\`npm test && forge lint\` passes covering idempotent seed (no duplicates on repeat), idempotent reset, and resolver wiring

## Acceptance criteria
- [ ] \`seedDemoData\` creates 2 demo versions and \`lc-demo\` issues idempotently (re-running creates 0 duplicates) and populates Launches, Impact, Readiness, and Assets
- [ ] \`resetDemoData\` deletes \`lc-demo\` Jira issues and demo KVS state cleanly (re-running when empty succeeds without error)
- [ ] \`seedDemoData\` and \`resetDemoData\` resolvers wired in \`src/index.js\`
- [ ] \`npm test\` and \`forge lint\` pass

## Blocked by
None (can start immediately)
EOF
)")
t17=$(echo "$t17_url" | sed 's#.*/##')
t17_db=$(gh api "repos/$REPO/issues/$t17" --jq .id)
gh api --method POST "repos/$REPO/issues/$epic/sub_issues" -F "sub_issue_id=$t17_db" >/dev/null 2>&1 || true
echo "T17=$t17"

# T-18
t18_url=$(gh issue create --repo "$REPO" --label feature --title "Demo Data Seed and Reset UI controls in Global Page (F10)" --body "$(cat <<EOF
## Parent
Part of #$epic (\`e8-demo-data\`)

## What to build
Add \`Seed Demo Data\` and \`Reset Demo Data\` buttons to \`src/ui/global-page.jsx\` (accessible both from the empty \`Readiness Board\` state and the \`Settings\` tab), wired to \`seedDemoData\` and \`resetDemoData\` resolvers, automatically refreshing the Readiness Board and Settings after completion and showing loading/success/error states.

## Requirements
R6.1

## New infrastructure
none

## Files
src/ui/global-page.jsx, test/demo-seeder.test.js

## Proof
\`npm test && forge lint\` passes and \`DEMO_RESOLVERS\` are wired in \`global-page.jsx\`

## Acceptance criteria
- [ ] \`Seed Demo Data\` and \`Reset Demo Data\` buttons rendered in \`global-page.jsx\` with loading/error/success feedback
- [ ] Completing seed or reset automatically refreshes the Readiness Board and Settings state
- [ ] \`npm test\` and \`forge lint\` pass

## Blocked by
- #$t17
EOF
)")
t18=$(echo "$t18_url" | sed 's#.*/##')
t18_db=$(gh api "repos/$REPO/issues/$t18" --jq .id)
gh api --method POST "repos/$REPO/issues/$epic/sub_issues" -F "sub_issue_id=$t18_db" >/dev/null 2>&1 || true
gh api --method POST "repos/$REPO/issues/$t18/dependencies/blocked_by" -F "issue_id=$t17_db" >/dev/null 2>&1 || true
echo "T18=$t18"
