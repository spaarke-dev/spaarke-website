/**
 * The scroll margin for a report section's anchor (`exhibit-<id>`): on desktop the site header, the lab toolbar and the
 * held report header stay on screen, so a link from the Summary lands with the section's title just below them, not on
 * its card row (Ralph's review, 2026-12-16). The same calc the report header and the Data tables use.
 */
export const ANCHOR_SCROLL = "scroll-mt-32 md:scroll-mt-[calc(var(--site-h,88px)+var(--lab-bar-h,0px)+var(--report-head,0px)+12px)]";
