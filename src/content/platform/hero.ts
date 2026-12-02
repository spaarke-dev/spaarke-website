import type { HeroClipSet } from "@/components/services/HeroMedia";

/**
 * Platform hero backdrop: short loops of the product itself, recorded from the
 * demo environment with fictional data (no stock footage). One is picked at
 * random on each page load, like the Services hero.
 *
 * 1. Daily Briefing: counts, AI summary, tasks.
 * 2. Copilot in Word: review a contract with the firm's playbook.
 * 3. Apply edits with comments; the redline; accept all changes.
 * 4. Save to Spaarke: find the matter, file the document, AI profile.
 * 5. Email the filed document from Word.
 * 6. Invoice review: open an invoice from the worklist, read the AI task
 *    codes, accept a line with a note.
 * 7. Decide the invoice: add a discount adjustment, approve and record.
 *
 * Each loop is 7 to 15 s and ends by dissolving into its first frame, so the
 * loop point does not show. Files: platform-N.mp4 (1280 wide; 1280x800, or
 * 1280x720 for the invoice loops), platform-N-sm.mp4 (640 wide, phones) and
 * platform-N.jpg (first frame, the poster), served from Azure blob storage
 * (account stspaarkewebsite, public-read container "videos") under versioned
 * folders with a one-year immutable cache: a file is never replaced in place;
 * a new or changed loop goes in a new folder (v1 holds 1 to 5, v2 holds 6 and
 * 7). If no loop can play, the hero keeps its animated isometric backdrop.
 */
const BLOB = "https://stspaarkewebsite.blob.core.windows.net/videos/platform/hero";

const loop = (version: string, n: number, focus: string) => ({
  src: `${BLOB}/${version}/platform-${n}.mp4`,
  small: `${BLOB}/${version}/platform-${n}-sm.mp4`,
  poster: `${BLOB}/${version}/platform-${n}.jpg`,
  focus,
});

export const platformHeroMedia: HeroClipSet = {
  // `focus` is the CSS object-position: the Word and invoice loops keep the
  // right-hand pane in view; the rest fades under the wash.
  videos: [
    loop("v1", 1, "45% 50%"),
    loop("v1", 2, "100% 50%"),
    loop("v1", 3, "85% 50%"),
    loop("v1", 4, "100% 50%"),
    loop("v1", 5, "100% 50%"),
    loop("v2", 6, "85% 50%"),
    loop("v2", 7, "70% 50%"),
  ],
};
