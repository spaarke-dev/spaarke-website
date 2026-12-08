# Task 012: Fit questionnaire, six questions

**Phase:** 1 - Investor workspace
**Status:** not-started
**Estimated:** 3 hours
**Dependencies:** 011
**Tags:** forms, react, storage

## Goal

Six questions plus comments, answered per participant, partial answers saved privately with return (FR-23).

## Context

Replaces the three-step fit card. The investment range is informational (owner decision 2).

## Steps

1. Questions: thesis alignment, stage, investment range (under $50K, $50K to $100K, $100K to $250K, over $250K, prefer not to say), comfort with technology-led managed operations, timing, relationship objectives; option texts as approved material.
2. Save on each answer; resume where left; the informational note on the range question.
3. Keep writing the activity log entries the pipeline and stages use (fit, timing).
4. Checks: cross-device persistence; per-participant separation.
5. Update TASK-INDEX.md.

## Expected Outputs

- `src/components/investor/FitQuestions.tsx`
- `src/lib/market/investor-answers.ts`
- `src/app/api/investor/fit/**`

## Acceptance Criteria

- [ ] FR-23 acceptance.
- [ ] Old fit answers still show in the pipeline.

## Notes

Question texts other than the range bands live in material so Ralph can edit them.
