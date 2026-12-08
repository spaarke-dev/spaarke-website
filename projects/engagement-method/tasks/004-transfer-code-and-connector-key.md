# Task 004: QR transfer code and connector key

**Phase:** 0 - Foundations
**Status:** not-started
**Estimated:** 3 hours
**Dependencies:** 003
**Tags:** security, api

## Goal

The QR code carries a one-use, ten-minute transfer code, and the connector uses its own key that the investor can turn off (FR-05 to FR-07). Entry gets no new steps.

## Context

Owner decision 1 (2026-12-08): keep entry easy, keep the personal key personal.

## Steps

1. Transfer codes: random, stored hashed with expiry in `MaInvestorAlerts` or a small new partition; `/i/t/<code>` redeems once into the session and redirects to the page.
2. The `OtherDevice` QR encodes the transfer URL; a new code per page load.
3. Connector keys: per participant, random, stored hashed; the connector card shows the URL with it, Turn off and New key; `/mcp/i/<connectorKey>` replaces the personal key in the path.
4. Checks: replay and expiry of transfer codes; a turned-off connector key fails at once while the personal link works; the personal key never appears in the QR SVG.
5. Update TASK-INDEX.md.

## Expected Outputs

- `src/lib/engagement/transfer.ts`, `connector-keys.ts`
- `src/app/i/t/[code]/route.ts`
- `src/components/investor/ConnectorCard.tsx`, the QR card
- `src/app/mcp/i/**`

## Acceptance Criteria

- [ ] Acceptance of FR-06 and FR-07 in the checks.
- [ ] No added step to get in.

## Notes

No investor has a connector URL yet (invitations held), so the old path can stop without a grace period. Keys never logged.
