import { INVESTOR_VIEW_IDS, investorViews } from "@/components/scenario/investor/views";

/**
 * The investor material as citable sources (investor raise FR-17). Pure, so
 * the citation verifier can use it without reaching storage.
 *
 * Each text is cited as a whole, `[[cite:investor-overview]]`, and the chip
 * points at the view of the workspace that shows it. The texts are Ralph's
 * own markdown, written in the admin area, so their headings are not known
 * at build time; a heading anchor the model adds is dropped.
 *
 * Engagement Method FR-28 adds two kinds, so a citation opens the exact place
 * it comes from, inside the workspace: a slide of the deck,
 * `[[cite:investor-slide-4]]`, and a Scenario Lab view,
 * `[[cite:investor-lab-funding]]` (never the staff-only dilution view, which
 * is not among the lab's views).
 */

export const INVESTOR_SOURCE_PREFIX = "investor-";

/** The material texts the assistant reads, in the order the prompt prints them. */
export const INVESTOR_SOURCES = {
  overview: { title: "Spaarke in brief", href: "/investor/thesis" },
  bio: { title: "About Ralph", href: "/investor/thesis" },
  memo: { title: "The round", href: "/investor#round" },
  qa: { title: "Questions and answers", href: "/investor#ask" },
  deck_text: { title: "The deck", href: "/investor/thesis" },
} as const;

export type InvestorSourceName = keyof typeof INVESTOR_SOURCES;

export function investorSourceSlug(name: InvestorSourceName): string {
  return `${INVESTOR_SOURCE_PREFIX}${name}`;
}

/** The citation slug for one slide of the deck. */
export function slideSourceSlug(n: number): string {
  return `${INVESTOR_SOURCE_PREFIX}slide-${n}`;
}

/** The citation slug for one Scenario Lab view. */
export function labSourceSlug(id: string): string {
  return `${INVESTOR_SOURCE_PREFIX}lab-${id}`;
}

/** The workspace address of a slide and of a lab view; the deck viewer and the lab read the query. */
export const slideHref = (n: number) => `/investor/thesis?slide=${n}`;
export const labHref = (id: string) => `/investor/lab?view=${id}`;

const MAX_SLIDES = 60;

/** The source a citation slug names, or null. */
export function investorSource(slug: string): { name: string; title: string; href: string } | null {
  if (!slug.startsWith(INVESTOR_SOURCE_PREFIX)) return null;
  const name = slug.slice(INVESTOR_SOURCE_PREFIX.length);
  const slide = /^slide-([1-9][0-9]?)$/.exec(name);
  if (slide) {
    const n = Number(slide[1]);
    return n <= MAX_SLIDES ? { name, title: `Slide ${n}`, href: slideHref(n) } : null;
  }
  const lab = /^lab-([a-z0-9-]+)$/.exec(name);
  if (lab) {
    if (!(INVESTOR_VIEW_IDS as readonly string[]).includes(lab[1])) return null;
    const v = investorViews.find((x) => x.id === lab[1])!;
    return { name, title: `Scenario Lab: ${v.title}`, href: labHref(v.id) };
  }
  if (!Object.hasOwn(INVESTOR_SOURCES, name)) return null;
  const s = INVESTOR_SOURCES[name as InvestorSourceName];
  return { name, title: s.title, href: s.href };
}
