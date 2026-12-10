# Investor raise: task index

Status values are `not-started`, `in-progress`, `blocked` and `done`, and each task is sized at 2 to 4 hours.

## Phase 0: Spike and setup

| Task | Title | Depends on | Status |
|---|---|---|---|
| [001](001-spike.md) | Spike | none | done (MCP route and phone playback verified at UAT) |
| [002](002-azure-setup.md) | Azure setup | none | done (SWA preview settings checked at UAT) |

## Phase 1: Foundations

| Task | Title | Depends on | Status |
|---|---|---|---|
| [010](010-raise-campaign-and-fields.md) | Raise campaign and new fields | none | done |
| [011](011-stages.md) | Stages | 010 | done (375 px and axe checked at UAT) |
| [012](012-investor-access.md) | Investor access | 001, 002, 010 | done |
| [013](013-investor-material.md) | Investor material | 002, 010 | done |

## Phase 2: The investor page

| Task | Title | Depends on | Status |
|---|---|---|---|
| [020](020-page-and-timeline.md) | Page and timeline | 011, 012, 013 | done |
| [021](021-video-overview-deck.md) | Video, overview and deck | 001, 020 | done (video on a phone at UAT) |
| [022](022-booking-and-actions.md) | Booking and investor actions | 001, 020 | done (test booking at UAT) |

## Phase 3: Share with a colleague

| Task | Title | Depends on | Status |
|---|---|---|---|
| [030](030-share-flow.md) | Share flow | 012, 020 | done |
| [031](031-share-invitation-and-opt-out.md) | Share invitation and opt-out | 002, 030 | done (real send at UAT) |

## Phase 4: Chat and connector

| Task | Title | Depends on | Status |
|---|---|---|---|
| [040](040-investor-mode.md) | Investor mode | 001, 013 | done (eval runs at UAT) |
| [041](041-chat-and-transcripts.md) | Chat on the page and transcripts | 040 | done (live check at UAT) |
| [042](042-privacy-section.md) | Privacy section | 041 | done (draft PR 260, held) |
| [043](043-personal-connector.md) | Personal connector | 001, 012, 013 | done (Claude test at UAT) |

## Phase 5: What Ralph sees

| Task | Title | Depends on | Status |
|---|---|---|---|
| [050](050-pipeline.md) | Pipeline | 011, 022 | done (axe at 090) |
| [051](051-alerts-and-report.md) | Alerts and morning report | 022, 030, 041 | done (live sends at UAT) |
| [052](052-shared-inboxes.md) | Shared inboxes | 030, 051 | done (live check at UAT) |
| [053](053-page-layout.md) | Page layout from UAT | 020, 040 | done (Ralph to review on the preview) |
| [054](054-sign-in-links.md) | Sign-in links and access requests | 030, 052 | done (Ralph to try on the preview) |
| [055](055-deck-viewer.md) | The deck on the page | 013, 053 | done (Ralph to review on the preview) |
| [090](090-project-wrap-up.md) | Project wrap-up | all | in-progress (in UAT; closes after Ralph's checks) |
