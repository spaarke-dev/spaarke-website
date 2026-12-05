# Task 021: Video, overview and deck

**Phase:** 2 (The investor page)
**Status:** not-started
**Estimated:** 3 hours
**Dependencies:** 001, 020
**Tags:** nextjs, react, storage, api

## Goal

The video plays and the deck opens from short-lived signed links, and each first view is logged on the member.

## Context

FR-07, FR-08 and owner decision 6.

## Steps

1. `GET /api/investor/file?f=video|deck`: session required; returns a 2-hour SAS link for the campaign's blob, or 404 when it does not exist.
2. The video section: the browser's own player, `preload="metadata"`, a poster frame if the spike shows one is worth it. The first play in a session posts `investor.video`.
3. "Read the overview" opens the full text and posts `investor.overview`; opening the deck posts `investor.deck`.
4. `POST /api/investor/event` for these events: session required, a fixed list of event names, once per session per event.
5. Checks and browser: links expire; events log once; stage 2 completes; playback on iOS Safari and Android Chrome.
6. Update TASK-INDEX.md.

## Expected outputs

- `src/app/api/investor/file/route.ts`
- `src/app/api/investor/event/route.ts`
- Video, overview and deck components

## Acceptance criteria

- [ ] The blob is never public; the link stops working after 2 hours.
- [ ] Each first view shows once on the timeline and completes stage 2.
- [ ] The video plays and seeks on a phone.

## Notes

Spec references: FR-07, FR-08, FR-13 (content viewed).
