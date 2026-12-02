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
 *
 * Each loop is 7 to 14 s and ends by dissolving into its first frame, so the
 * loop point does not show. Files: platform-N.mp4 (1280x800),
 * platform-N-sm.mp4 (640x400, phones) and platform-N.jpg (first frame, the
 * poster), served from Azure blob storage (account stspaarkewebsite,
 * public-read container "videos") under a versioned folder with a one-year
 * immutable cache: to change a loop, upload to a new folder (v2) and change
 * PLATFORM_HERO. If no loop can play, the hero keeps its animated isometric
 * backdrop.
 */
const PLATFORM_HERO = "https://stspaarkewebsite.blob.core.windows.net/videos/platform/hero/v1";

const loop = (n: number, focus: string) => ({
  src: `${PLATFORM_HERO}/platform-${n}.mp4`,
  small: `${PLATFORM_HERO}/platform-${n}-sm.mp4`,
  poster: `${PLATFORM_HERO}/platform-${n}.jpg`,
  focus,
});

export const platformHeroMedia: HeroClipSet = {
  // `focus` is the CSS object-position: the Word loops keep the side pane (on
  // the right) in view; the document fades under the wash.
  videos: [loop(1, "45% 50%"), loop(2, "100% 50%"), loop(3, "85% 50%"), loop(4, "100% 50%"), loop(5, "100% 50%")],
};
