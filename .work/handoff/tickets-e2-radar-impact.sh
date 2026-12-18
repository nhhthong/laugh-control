#!/usr/bin/env bash
set -euo pipefail

REPO="nhhthong/laugh-control"

epic_url=$(gh issue create --repo "$REPO" --label epic --title "E2: Release Radar (F1) & Impact Classification (F2)" --body "$(cat <<'EOF'
## Overview

Epic `e2-radar-impact` (Milestone M1): implement Release Radar version scanning (`F1`) and deterministic impact classification with manual override (`F2`, `D-1`).

## Requirements
R1.1, R1.2, R1.3
EOF
)")
epic=$(echo "$epic_url" | sed 's#.*/##')
echo "EPIC=$epic"

# T-7
t7_url=$(gh issue create --repo "$REPO" --label feature --title "Release radar scanner, version triggers, and scheduled trigger (F1)" --body "$(cat <<EOF
## Parent
Part of #$epic (\`e2-radar-impact\`)

## What to build
Implement the Release Radar (\`F1\`): scan Jira versions in \`Settings.watchedProjects\` within \`lookaheadDays\`, compute \`T-minus\` days and \`Launch\` status (\`upcoming\`/\`released\`/\`archived\`), persist via \`upsertLaunch\`, wire \`versionTrigger\` + \`scheduledTrigger\` (daily) in \`manifest.yml\`, and expose \`checkNow\` + \`listLaunches\` resolvers with a Launch Radar list & "Check now" button in \`global-page.jsx\`.

## Requirements
R1.1

## New infrastructure
scheduledTrigger

## Files
manifest.yml, src/radar/scanner.js, src/triggers/version.js, src/index.js, src/ui/global-page.jsx, test/radar.test.js

## Proof
\`npm test && forge lint\` passes covering lookahead window filtering, T-minus calculation, trigger-to-scan wiring, and \`checkNow\` resolver

## Acceptance criteria
- [ ] \`scanWatchedProjects\` fetches versions for \`Settings.watchedProjects\` and upserts \`Launch\` records within \`lookaheadDays\` (plus released versions)
- [ ] \`versionTrigger\` calls scan for non-\`selfGenerated\` watched-project events; \`scheduledTrigger\` declared in \`manifest.yml\` (\`interval: day\`)
- [ ] \`checkNow\` and \`listLaunches\` resolvers wired in \`src/index.js\` and rendered with a "Check now" button in \`global-page.jsx\`
- [ ] \`npm test\` and \`forge lint\` pass with 0 errors and 0 warnings

## Blocked by
None (can start immediately)
EOF
)")
t7=$(echo "$t7_url" | sed 's#.*/##')
t7_db=$(gh api "repos/$REPO/issues/$t7" --jq .id)
gh api --method POST "repos/$REPO/issues/$epic/sub_issues" -F "sub_issue_id=$t7_db" >/dev/null 2>&1 || true
echo "T7=$t7"

# T-8
t8_url=$(gh issue create --repo "$REPO" --label feature --title "Deterministic impact classification rules and manual override (F2, D-1)" --body "$(cat <<EOF
## Parent
Part of #$epic (\`e2-radar-impact\`)

## What to build
Implement deterministic impact classification (\`F2\`, \`D-1\` no-LLM): fetch issues in a Launch's fix version, classify \`customerFacing\` and affected \`departments\` via issue type, labels (\`customer-facing\`, \`pricing\`, \`breaking-change\`, \`privacy\`), components, and keywords, persist \`ImpactItem\`s (\`source: 'rule'\`), preserve \`source: 'manual'\` overrides on re-scan, and expose \`scanLaunchImpact\` / \`listLaunchImpact\` / \`setImpactOverride\` resolvers + Impact toggle UI in \`global-page.jsx\`.

## Requirements
R1.2, R1.3

## New infrastructure
none

## Files
src/radar/impact.js, src/index.js, src/ui/global-page.jsx, test/impact.test.js

## Proof
\`npm test && forge lint\` passes covering rule matching, \`manual\` override preservation on re-scan, and resolver round-trip

## Acceptance criteria
- [ ] Rule classifier maps issue type, labels (\`customer-facing\`, \`pricing\`, \`breaking-change\`, \`privacy\`), components, and keywords to \`customerFacing\` + \`departments[]\`
- [ ] Re-scanning preserves existing \`ImpactItem\` entries with \`source: 'manual'\`
- [ ] \`scanLaunchImpact\`, \`listLaunchImpact\`, and \`setImpactOverride\` resolvers wired in \`src/index.js\` and accessible in \`global-page.jsx\`
- [ ] \`npm test\` and \`forge lint\` pass

## Blocked by
- #$t7
EOF
)")
t8=$(echo "$t8_url" | sed 's#.*/##')
t8_db=$(gh api "repos/$REPO/issues/$t8" --jq .id)
gh api --method POST "repos/$REPO/issues/$epic/sub_issues" -F "sub_issue_id=$t8_db" >/dev/null 2>&1 || true
gh api --method POST "repos/$REPO/issues/$t8/dependencies/blocked_by" -F "issue_id=$t7_db" >/dev/null 2>&1 || true
echo "T8=$t8"
