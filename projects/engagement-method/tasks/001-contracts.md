# Task 001: Contracts between tracks

**Phase:** 0 - Foundations
**Status:** done (Track B acknowledgement pending)
**Estimated:** 3 hours
**Dependencies:** none
**Tags:** typescript, architecture

## Goal

`notes/contracts.md` defines every interface the tracks build to (C1 to C6), and website-update-r3 has acknowledged the C4 part.

## Context

Spec Phase 0 and the guide's rule: shared contracts before overlapping features. website-update-r3 waits for this before porting the v07 engines.

## Steps

1. C1 records: `CampaignKind` additions (`member`, `corporate`), the `Engagement` type and `MaEngagements` table (partition program slug, row key engagement ID), `Member.engagementId`, the grouping rule (organization, else email domain, else the person at a personal address), lookups.
2. C2 access: `Principal` (participant, staff), `ResourceClass` (public, introductory, diligence, organization, private-draft, internal), `authorize(principal, action, resource)`, the audit entry, the 404 rule.
3. C3 shell: the layout's props (engagement type, participants, stage, nav items, footer) and how pages plug in.
4. C4 scenarios: engine module exports (`ENGINE_VERSION`, `defaults` removed, `validate`, `calculate`/views, `migrate(fromVersion, inputs, baseline)`), the assumption-set blob shape (engine version, version, status, activation case, audience, inputs), component props as agreed with website-update-r3 (`value`, `baseline`, `onChange`, `status`, `readOnly`, `views`, `extraViews`, `disclosure`, `audience`, `onShareRequest`), `MaScenarios` rows and the scenario API routes.
5. C5 assistant: the view context passed to the chat (view, slide, lab view) and, for Phase 3, the tool names and their validation.
6. C6 content: material status and audience fields, the approval rule.
7. Send the C4 section to website-update-r3; record its acknowledgement in the file.
8. Update TASK-INDEX.md.

## Expected Outputs

- `projects/engagement-method/notes/contracts.md`

## Acceptance Criteria

- [ ] Every Phase 0 task can start from the file without guessing a name or shape.
- [ ] website-update-r3 has acknowledged C4 (or its changes are folded in).
- [ ] No figures, names or keys in the file.

## Notes

Keep names consistent with the existing code: `Campaign`, `Member`, `InvestorAccess`, `MaterialName`. Contract changes after this task are agreed by message first.
