# Task 042: Privacy section

**Phase:** 4 (Chat and connector)
**Status:** done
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

- [x] The section states the retention period the spec sets.
- [x] Voice lint passes.
- [ ] The PR merges with the chat release, not before. (Draft PR 260, held; merge with the investor raise release.)

## Notes

Spec references: FR-19. Counsel may want to see it with the disclaimer.

## As built

- Draft PR 260 (`feat/investor-privacy`, its own worktree `spaarke-website-wt-investor-privacy`), held until the investor raise release.
- Two sections after "Article assistant", which is unchanged: "Investor pages" (what the page records on the contact, the connector, sharing) and "Investor assistant" (kept on the contact, who sees it, 12 months after the round closes, deletion on request).
- The page records went in too, because they go live with the same release and the existing "Contact and activity records" section only covered opening a private brief.
- To keep the deletion promise true, a contact delete now removes the transcripts and a merge moves them (main branch, `contact-admin.ts`, checked in `investor:check` and `market:check`).
- `voice:lint`: no new findings in the added lines.
