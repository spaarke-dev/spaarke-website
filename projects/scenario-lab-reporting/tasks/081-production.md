# Task 081: Production deployment and verification

**Phase:** 8, Release
**Status:** completed
**Estimated:** 2 hours
**Dependencies:** 080
**Tags:** deploy, swa

## Goal

Merged and live; App Insights clean; investor routes verified.

## Context

Milestone M8.

## Steps

1. Merge on Ralph's say-so.
2. Verify live, check App Insights with --offset.
3. Verify the acceptance criteria.
4. Update TASK-INDEX.md and current-task.md.

## Expected Outputs

- deployment

## Acceptance Criteria

- [x] No server errors
- [x] Investor routes verified

## Notes

See spec.md and notes/contracts.md.

## Release record

2026-12-13: PR 318 merged (6f04ab1), production deploy succeeded. Set investor-v5 2026-12-13 (model 05.03, the UAT4 figures) uploaded to inv-1 after the deploy; inv-1 moved from 2026-12-12 to 2026-12-13. Production /, /investor, /investor/lab 200, /admin/plan redirects to sign-in. App Insights (45 minutes after deploy): 33 requests, no 5xx, no exceptions. Keys were not entered on production.
