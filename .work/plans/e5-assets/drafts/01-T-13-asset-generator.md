# T-13: Deterministic role-based launch asset generator and approval workflow (F5, D-1)

**Type:** feature
**Parent:** e5-assets
**Tracker:** #24
**Requirements:** R3.1
**Blocked by:** None (can start immediately)
**Status:** ready
**New infrastructure:** none
**Files:** src/assets/generator.js, src/index.js, test/assets.test.js
**Proof:** `npm test && forge lint` passes covering all 6 asset types, conditional `legal-note`, `sourceIssueKeys` citation, and `approved` preservation
**Step:**
**Base:**
**Baseline:**

**What to build:** Implement deterministic template-based launch asset generation (`F5`, `D-1`): generate role-based Markdown drafts (`faq`, `kb`, `talk-track`, `email`, `brief`, and conditional `legal-note` for `privacy`/`pricing` or `legal` impact) citing `sourceIssueKeys`, persist `Asset` records (`draft`/`approved`), preserve `approved` assets on re-generation, and wire `generateLaunchAssets`, `listLaunchAssets`, `updateAsset`, and `approveAsset` resolvers in `src/index.js`.

- [ ] Generates `faq`, `kb`, `talk-track`, `email`, `brief`, and conditional `legal-note` with `sourceIssueKeys` cited in content
- [ ] Re-generating assets preserves existing `approved` assets without overwriting them
- [ ] `generateLaunchAssets`, `listLaunchAssets`, `updateAsset`, and `approveAsset` resolvers wired and validated in `src/index.js`
- [ ] `npm test` and `forge lint` pass

## Test plan (added by /dev:implement-ticket)

## Result
