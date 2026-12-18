# T-13: Deterministic role-based launch asset generator and approval workflow (F5, D-1)

**Type:** feature
**Parent:** e5-assets
**Tracker:** #24
**Requirements:** R3.1
**Blocked by:** None (can start immediately)
**Status:** done
**New infrastructure:** none
**Files:** src/assets/generator.js, src/index.js, test/assets.test.js
**Proof:** `npm test && forge lint` passes covering all 6 asset types, conditional `legal-note`, `sourceIssueKeys` citation, and `approved` preservation
**Step:** review
**Base:** d74310f
**Baseline:**

**What to build:** Implement deterministic template-based launch asset generation (`F5`, `D-1`): generate role-based Markdown drafts (`faq`, `kb`, `talk-track`, `email`, `brief`, and conditional `legal-note` for `privacy`/`pricing` or `legal` impact) citing `sourceIssueKeys`, persist `Asset` records (`draft`/`approved`), preserve `approved` assets on re-generation, and wire `generateLaunchAssets`, `listLaunchAssets`, `updateAsset`, and `approveAsset` resolvers in `src/index.js`.

- [x] Generates `faq`, `kb`, `talk-track`, `email`, `brief`, and conditional `legal-note` with `sourceIssueKeys` cited in content
- [x] Re-generating assets preserves existing `approved` assets without overwriting them
- [x] `generateLaunchAssets`, `listLaunchAssets`, `updateAsset`, and `approveAsset` resolvers wired and validated in `src/index.js`
- [x] `npm test` and `forge lint` pass

## Test plan (added by /dev:implement-ticket)

- `test/assets.test.js`:
  - `generateLaunchAssets` creates all 5 base role-based Markdown drafts (`faq`, `kb`, `talk-track`, `email`, `brief`) citing `sourceIssueKeys` and `issueDetails[key].summary`
  - Fallback to all `ImpactItem`s when none have `customerFacing === true`
  - Conditional `legal-note` generated when `legal` department or `privacy`/`pricing` labels are present
  - Re-generation preserves existing `approved` assets unless `force: true`
  - Throws when `Launch` is not found
  - `updateAssetContent` and `approveAsset` validate inputs and manage `draft`/`approved` transitions
  - `resolverHandler` validates inputs for `generateLaunchAssets`, `listLaunchAssets`, `updateAsset`, and `approveAsset`

## Result

- Implemented `src/assets/generator.js` (`generateLaunchAssets`, `updateAssetContent`, `approveAsset`), wired resolvers in `src/index.js`, and added `test/assets.test.js`.
- Verified with `npm test && forge lint`: 69/69 tests passed, 0 lint issues.
