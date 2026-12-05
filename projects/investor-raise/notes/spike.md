# Task 001 spike

Answered 2026-12-05 from the code on `feat/investor-raise` (main at PR 259). Two answers need a deployed preview and a real phone, so they are marked for the UAT preview rather than a throwaway deployment: the PR for this project builds one anyway.

## 1. Key to member

**Answer: two point reads, no new index.**

- A member's key is the RowKey of its `PrivateBriefs` row (`private-brief.ts`, partition `brief`). Rows written from a campaign carry `campaign` (the slug) and `label` (`<slug>:<code>`, `codes.ts` `briefLabelFor`).
- `findMemberByBriefLabel(label)` in `campaigns.ts` reads the phase 1 brief label index (partition `brief` in the campaigns table) and returns `{ campaignSlug, contactId }`.
- So `/i/<key>` is: `getEntity("brief", key)` on `PrivateBriefs`, check `active !== false` and that the row has a campaign, then `findMemberByBriefLabel(row.label)`, then `getMember` for the live member row (removed members fail here).
- `getPrivateBrief` today returns only label, text and audience, and refuses a row with empty text. Access needs its own reader (`briefRowForKey`) that returns campaign and label and does not care about text, because a raise member's brief serves the material, not the row's text.

**Changes the plan:** none. Task 012 adds `briefRowForKey` to `private-brief.ts`.

## 2. Personal MCP route on SWA

**Answer: a Next.js route handler at `src/app/mcp/i/[key]/route.ts` is served like `/mcp`.**

- `/mcp` is an App Router route handler (`src/app/mcp/route.ts`), not a SWA function or a rewrite. The site runs as a Next.js hybrid app on SWA, which hands every non-static path to the Next server, so a dynamic segment under it needs no `staticwebapp.config.json` change. The config has no route that would catch `/mcp/*`.
- The handler builds its server per request (`buildMcpServer`), so the personal route reuses it with an extra tool.
- **Verify at UAT:** add the preview's `/mcp/i/<key>` as a custom connector in Claude and call the tool.

**Changes the plan:** none.

## 3. Video from private storage

**Answer: serve the MP4 straight from Blob Storage with a short-lived read SAS, not through the site.**

- The investor overview PDF is streamed through the server (`downloadToBuffer` in `investor-overview.ts`). That is fine for a 180 KB PDF and wrong for a video: the SWA function would buffer the whole file and could not answer the byte-range requests that seeking and iOS Safari need.
- Blob Storage answers range requests itself. With the content type set to `video/mp4` at upload and the file exported with `+faststart`, a SAS link plays and seeks in Safari, Chrome and Firefox. The SAS is signed with the account key already in `STORAGE_ACCOUNT_CONNECTION` (`StorageSharedKeyCredential`), read-only, one blob, 2 hours.
- The site sends no Content-Security-Policy, so a `*.blob.core.windows.net` media source needs no header change.
- The deck PDF uses the same SAS pattern, so a large deck is fine too.
- **Verify at UAT:** play and seek the real video on an iPhone and an Android phone from the preview.

**Changes the plan:** task 021 signs SAS links in `src/lib/market/investor-files.ts`; the upload script sets `Content-Type` and warns when the MP4 has no `faststart` atom.

## 4. Chat cost with the investor material

**Answer: about $0.13 a cache write and $0.03 to $0.07 a question; the material belongs in the cached prefix.**

- Today the cached prefix (tool, routing index, instructions) is 9,542 tokens, and a cache write costs about $0.042 (`article-insights-assistant/notes/cost-model.md`, measured 2026-12-02 on `spaarke-website-claude-sonnet-5`).
- Five material texts of about 15,000 words in all add about 20,000 tokens, so the investor prefix is about 30,000 tokens: a cache write of about $0.13, once an hour per campaign while investors are active (1-hour TTL), and cache reads of under a cent a call.
- A question that also reads two articles stays near today's warm cost: about $0.03 to $0.07.
- The investor instructions differ from the library's, so the investor prefix is its own cache entry and never disturbs the article assistant's.
- At 100 investors and a generous 20 questions each over the raise, the chat costs well under $200. The existing spend ceiling (`ceiling.ts`) still applies.

**Changes the plan:** none. Task 040 measures the real numbers with the real material, as `measure-insights-cost.ts` does.

## 5. Booking with the investor's details

**Answer: a booking already lands on the contact by email; the form needs a prefill.**

- `/api/meet/book` calls `recordMeeting` (`writers.ts`), which resolves the contact by the booker's email and logs `meeting.booked`. A booking made with the member's own email completes stage 3 with no new code.
- `MeetBookingFlow` has no prefill today. It asks for name, email, organization (required), role and topic.
- Task 022 adds an optional `prefill` prop (`name`, `email`, `organization`) and a `lockIdentity` flag: name and email shown read-only, organization filled when the contact has one and editable otherwise. `LetsMeetPanel` passes it through.
- If an investor books with another address, the booking still works and logs on that address's contact. The pipeline will show the call as not booked; Ralph can mark it.

**Changes the plan:** none beyond task 022's existing step.

## Also found

- **Clarity.** `ClarityScript` is rendered in the root layout on every page. Task 012 makes it skip `/investor` and `/i/` by path. Because investor pages are reached directly, not through site navigation, Clarity never loads in an investor's tab.
- **Robots.** `staticwebapp.config.json` sets `X-Robots-Tag` per route for `/admin`. Task 012 adds the same for `/investor`, `/i/*`, `/api/investor/*` and `/mcp/i/*`, plus `Referrer-Policy: no-referrer` and `Cache-Control: no-store`.
