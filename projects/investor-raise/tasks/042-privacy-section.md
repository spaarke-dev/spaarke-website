# Task 042: Privacy section

**Phase:** 4 (Chat and connector)
**Status:** not-started
**Estimated:** 2 hours
**Dependencies:** 041
**Tags:** content, legal

## Goal

An "Investor assistant" section for `/privacy`, ready to merge with the release that turns the chat on.

## Context

FR-19. The live policy must not describe a feature before it exists, or miss one after.

## Steps

1. Write the section: what is kept, that it is linked to the investor, who sees it, how long it is kept (the retention assumption), how to ask for deletion.
2. Keep the "Article assistant" section unchanged.
3. Run `npm run voice:lint` on it.
4. Open it as its own PR, held unmerged until the chat goes live, as PR 90 was.
5. Update TASK-INDEX.md.

## Expected outputs

- Change to `src/app/privacy/page.tsx` in its own PR

## Acceptance criteria

- [ ] The section states the retention period the spec sets.
- [ ] Voice lint passes.
- [ ] The PR merges with the chat release, not before.

## Notes

Spec references: FR-19. Counsel may want to see it with the disclaimer.
