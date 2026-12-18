#!/usr/bin/env bash
set -euo pipefail

REPO="nhhthong/laugh-control"

epic_url=$(gh issue create --repo "$REPO" --label epic --title "E5: Launch Assets (F5) & Markdown Export (D-4)" --body "$(cat <<'EOF'
## Overview

Epic `e5-assets` (Milestone M2): deterministic template-based launch asset drafts (`F5`, `D-1`) with draft/approved workflow and copyable Markdown export (`D-4`, replacing Confluence `F7`).

## Requirements
R3.1, R3.2
EOF
)")
epic=$(echo "$epic_url" | sed 's#.*/##')
echo "EPIC=$epic"

# T-13
t13_url=$(gh issue create --repo "$REPO" --label feature --title "Deterministic role-based launch asset generator and approval workflow (F5, D-1)" --body "$(cat <<EOF
## Parent
Part of #$epic (\`e5-assets\`)

## What to build
Implement deterministic template-based launch asset generation (\`F5\`, \`D-1\`): generate role-based Markdown drafts (\`faq\`, \`kb\`, \`talk-track\`, \`email\`, \`brief\`, and conditional \`legal-note\` for \`privacy\`/\`pricing\` or \`legal\` impact) citing \`sourceIssueKeys\`, persist \`Asset\` records (\`draft\`/\`approved\`), preserve \`approved\` assets on re-generation, and wire \`generateLaunchAssets\`, \`listLaunchAssets\`, \`updateAsset\`, and \`approveAsset\` resolvers in \`src/index.js\`.

## Requirements
R3.1

## New infrastructure
none

## Files
src/assets/generator.js, src/index.js, test/assets.test.js

## Proof
\`npm test && forge lint\` passes covering all 6 asset types, conditional \`legal-note\`, \`sourceIssueKeys\` citation, and \`approved\` preservation

## Acceptance criteria
- [ ] Generates \`faq\`, \`kb\`, \`talk-track\`, \`email\`, \`brief\`, and conditional \`legal-note\` with \`sourceIssueKeys\` cited in content
- [ ] Re-generating assets preserves existing \`approved\` assets without overwriting them
- [ ] \`generateLaunchAssets\`, \`listLaunchAssets\`, \`updateAsset\`, and \`approveAsset\` resolvers wired and validated in \`src/index.js\`
- [ ] \`npm test\` and \`forge lint\` pass

## Blocked by
None (can start immediately)
EOF
)")
t13=$(echo "$t13_url" | sed 's#.*/##')
t13_db=$(gh api "repos/$REPO/issues/$t13" --jq .id)
gh api --method POST "repos/$REPO/issues/$epic/sub_issues" -F "sub_issue_id=$t13_db" >/dev/null 2>&1 || true
echo "T13=$t13"

# T-14
t14_url=$(gh issue create --repo "$REPO" --label feature --title "Launch Assets UI and Markdown export bundle (F5, D-4)" --body "$(cat <<EOF
## Parent
Part of #$epic (\`e5-assets\`)

## What to build
Implement \`exportLaunchAssetsMarkdown\` (\`D-4\` Markdown export replacing Confluence \`F7\`), wire \`exportLaunchAssets\` resolver in \`src/index.js\`, and add a \`Launch Assets\` section in \`src/ui/global-page.jsx\` (under \`Launch Detail\`) with \`Generate Assets\`, per-asset \`Approve\` toggle, inline content edit/save, and \`Export Markdown\` copyable output.

## Requirements
R3.2

## New infrastructure
none

## Files
src/assets/export.js, src/index.js, src/ui/global-page.jsx, test/assets-export.test.js

## Proof
\`npm test && forge lint\` passes covering Markdown export bundle formatting and \`exportLaunchAssets\` resolver

## Acceptance criteria
- [ ] \`exportLaunchAssetsMarkdown\` compiles launch assets into a structured Markdown document with status and \`sourceIssueKeys\`
- [ ] \`exportLaunchAssets\` resolver wired and validated in \`src/index.js\`
- [ ] \`global-page.jsx\` renders Launch Assets list, \`Generate Assets\`, \`Approve\`, edit/save, and \`Export Markdown\` under \`Launch Detail\`
- [ ] \`npm test\` and \`forge lint\` pass

## Blocked by
- #$t13
EOF
)")
t14=$(echo "$t14_url" | sed 's#.*/##')
t14_db=$(gh api "repos/$REPO/issues/$t14" --jq .id)
gh api --method POST "repos/$REPO/issues/$epic/sub_issues" -F "sub_issue_id=$t14_db" >/dev/null 2>&1 || true
gh api --method POST "repos/$REPO/issues/$t14/dependencies/blocked_by" -F "issue_id=$t13_db" >/dev/null 2>&1 || true
echo "T14=$t14"
