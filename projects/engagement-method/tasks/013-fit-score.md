# Task 013: Fit score and its rules

**Phase:** 1 - Investor workspace
**Status:** not-started
**Estimated:** 3 hours
**Dependencies:** 012
**Tags:** typescript, admin

## Goal

A completed questionnaire shows a score, fit name, description and next step, with Edit answers; rules editable in admin; never blocking (FR-24).

## Context

Ralph, 2026-12-08: a more formal measure of whether to move forward, never definitive.

## Steps

1. Rules in private storage: weight per answer, band thresholds, a name, description and next step per band; drafted defaults for Ralph's review at UAT.
2. `scoreFit(answers, rules)` pure, computed on the server; the result card and Edit answers.
3. Admin: rules editor (JSON-validated form), and the score with answers on the pipeline.
4. Checks: determinism; editing recomputes; no access change follows a score.
5. Update TASK-INDEX.md.

## Expected Outputs

- `src/lib/engagement/fit-score.ts`
- admin rules page
- `src/components/investor/FitResult.tsx`

## Acceptance Criteria

- [ ] FR-24 acceptance.

## Notes

Band names: Aligned, Potentially aligned, Timing mismatch, Not aligned.
