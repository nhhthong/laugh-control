#!/usr/bin/env bash
set -euo pipefail

REPO="nhhthong/laugh-control"

epic_url=$(gh issue create --repo "$REPO" --label epic --title "E7: JSM Affected Customers (F8) & Post-Launch Pulse (F9)" --body "$(cat <<'EOF'
## Overview

Epic `e7-jsm` (Milestone M3, `D-5`): implement affected JSM customer requests grouped by organization with draft "fixed" replies (`F8`) and 7-day post-release JSM ticket pulse vs 14-day baseline with spike alerts (`F9`), with graceful degradation when JSM is absent (`R0.7`).

## Requirements
R5.1, R5.2
EOF
)")
epic=$(echo "$epic_url" | sed 's#.*/##')
echo "EPIC=$epic"

# T-19
t19_url=$(gh issue create --repo "$REPO" --label feature --title "Affected JSM customer requests by organization and draft fixed replies (F8)" --body "$(cat <<EOF
## Parent
Part of #$epic (\`e7-jsm\`)

## What to build
Implement \`F8\` (\`R5.1\`): add \`AffectedRequest\` repository to \`src/storage/entities.js\`, build \`src/jsm/affected-customers.js\` to list JSM requests linked to a Launch's issues grouped by \`organization\` and generate draft \`"fixed"\` replies (draft only, never auto-sent; graceful \`unavailable\` fallback when JSM is absent per \`R0.7\`), wire resolvers in \`src/index.js\`, and render the \`Affected Customers (JSM)\` section in \`src/ui/global-page.jsx\` under \`Launch Detail\`.

## Requirements
R5.1

## New infrastructure
none

## Files
src/storage/entities.js, src/jsm/affected-customers.js, src/index.js, src/ui/global-page.jsx, test/jsm-customers.test.js

## Proof
\`npm test && forge lint\` passes covering org grouping, draft reply generation, graceful JSM-absent fallback, and resolver wiring

## Acceptance criteria
- [ ] \`AffectedRequest\` repository supports idempotent upsert, \`listAffectedRequests(launchId)\`, and cleanup in \`deleteLaunch\`
- [ ] \`scanAffectedCustomers\` groups linked JSM requests by \`organization\`, generates draft \`"fixed"\` replies citing release & source issue keys, and degrades gracefully when JSM is absent
- [ ] \`scanAffectedCustomers\`, \`listAffectedCustomers\`, and \`approveCustomerReply\` resolvers wired in \`src/index.js\` and rendered in \`global-page.jsx\`
- [ ] \`npm test\` and \`forge lint\` pass

## Blocked by
None (can start immediately)
EOF
)")
t19=$(echo "$t19_url" | sed 's#.*/##')
t19_db=$(gh api "repos/$REPO/issues/$t19" --jq .id)
gh api --method POST "repos/$REPO/issues/$epic/sub_issues" -F "sub_issue_id=$t19_db" >/dev/null 2>&1 || true
echo "T19=$t19"

# T-20
t20_url=$(gh issue create --repo "$REPO" --label feature --title "Post-launch 7-day JSM ticket pulse vs 14-day baseline and alert (F9)" --body "$(cat <<EOF
## Parent
Part of #$epic (\`e7-jsm\`)

## What to build
Implement \`F9\` (\`R5.2\`): add \`PulseSnapshot\` repository to \`src/storage/entities.js\`, build \`src/jsm/pulse.js\` to compare 7-day post-release JSM ticket volume against the 14-day pre-release baseline and flag spike alerts (graceful \`unavailable\` fallback when JSM is absent per \`R0.7\`), wire \`getLaunchPulse\` / \`refreshLaunchPulse\` resolvers and \`dailyScan\` hook in \`src/index.js\`, and render the \`Post-Launch Pulse\` panel in \`src/ui/global-page.jsx\`.

## Requirements
R5.2

## New infrastructure
none

## Files
src/storage/entities.js, src/jsm/pulse.js, src/index.js, src/ui/global-page.jsx, test/jsm-pulse.test.js

## Proof
\`npm test && forge lint\` passes covering 7-day vs 14-day baseline pulse calculation, alert threshold, and graceful JSM-absent fallback

## Acceptance criteria
- [ ] \`PulseSnapshot\` repository supports idempotent upsert, \`listPulseSnapshots(launchId)\`, and cleanup in \`deleteLaunch\`
- [ ] \`computePostLaunchPulse\` compares 7-day post-release JSM ticket counts against 14-day baseline, sets spike \`alert\`, and degrades gracefully when JSM is absent
- [ ] \`getLaunchPulse\` and \`refreshLaunchPulse\` resolvers wired in \`src/index.js\`, hooked into \`dailyScan\`, and rendered in \`global-page.jsx\`
- [ ] \`npm test\` and \`forge lint\` pass

## Blocked by
- #$t19
EOF
)")
t20=$(echo "$t20_url" | sed 's#.*/##')
t20_db=$(gh api "repos/$REPO/issues/$t20" --jq .id)
gh api --method POST "repos/$REPO/issues/$epic/sub_issues" -F "sub_issue_id=$t20_db" >/dev/null 2>&1 || true
gh api --method POST "repos/$REPO/issues/$t20/dependencies/blocked_by" -F "issue_id=$t19_db" >/dev/null 2>&1 || true
echo "T20=$t20"
