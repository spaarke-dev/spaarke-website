# Task 008: Assumption sets and the scenario store

**Phase:** 0 - Foundations
**Status:** done (2026-12-08; see contracts.md C4 "As built")
**Estimated:** 4 hours
**Dependencies:** 003, 007 (stubbed until it lands)
**Tags:** storage, api, typescript

## Goal

Approved assumption sets load from private storage with their status, and each participant's scenario autosaves privately with an explicit share to colleagues (FR-11, FR-12).

## Context

Figures stay out of git (owner decision 4); scenarios persist across devices (owner answer and assumption, 2026-12-08).

## Steps

1. Assumption sets: `private-investor/<program>/assumptions/<engine>/<version>.json` and `current.json`, cached five minutes like the slides; `scripts/engagement-upload.mjs <program> assumptions <file>` validates with the engine before upload.
2. `MaScenarios`: working copy per participant (partition engagement, row key `work:<contactId>:<engine>`), immutable snapshots (`snap:<id>`) with engine version, inputs, recomputed outputs, author, visibility, time; optimistic concurrency with ETags.
3. Routes `/api/engagement/scenarios` (get working copy, save, share, list shared) through `authorize`; outputs recomputed on the server; older engine versions open through `migrate`.
4. Checks: cross-device, share visibility, recompute parity, migration leaves the stored snapshot unchanged, another engagement gets 404.
5. Update TASK-INDEX.md.

## Expected Outputs

- `src/lib/scenario/store.ts`, `assumption-sets.ts`
- `src/app/api/engagement/scenarios/**`
- `scripts/engagement-upload.mjs`

## Acceptance Criteria

- [ ] FR-11 and FR-12 acceptance.
- [ ] No raw inputs in logs.

## Notes

Until 007 lands, use a stub engine with the contract's signature so the store and its checks are done first.
