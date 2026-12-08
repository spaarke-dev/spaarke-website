# Task 021: Video, overview and deck

**Phase:** 2 (The investor page)
**Status:** done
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

- [x] The blob is never public; the link stops working after 2 hours.
- [x] Each first view shows once on the timeline and completes stage 2.
- [ ] The video plays and seeks on a phone. (UAT: needs the real file.)

## Notes

Spec references: FR-07, FR-08, FR-13 (content viewed).

## As built

- `GET /api/investor/file?f=video|deck[&download=1]` returns a two-hour read link from `signedFileUrl`, or 404 while the file is not uploaded. The blob container stays private.
- `VideoPlayer`: the private file is fetched only on Play; the first play logs `investor.video`.
- `DeckActions`: View opens the PDF in a new tab (opened inside the click so a pop-up blocker allows it), Download sends it as an attachment; either logs `investor.deck`.
- `ReadTracker`: the overview counts as read after eight seconds on screen and logs `investor.overview`.
- `POST /api/investor/event` logs each event at most once a day per member (`logPageEvent`), so the timeline shows returns without a row per click. Any of the three completes "Get to know Spaarke".
- Overview, bio and memo render as plain Markdown (`format: "md"`, GFM tables), never MDX.
- Not verified locally: playback and seeking on a phone, which needs the real video (UAT).
