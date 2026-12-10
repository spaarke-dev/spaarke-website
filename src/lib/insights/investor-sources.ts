/**
 * The investor material as citable sources (investor raise FR-17). Pure, so
 * the citation verifier can use it without reaching storage.
 *
 * Each text is cited as a whole, `[[cite:investor-overview]]`, and the chip
 * points at the section of the investor page that shows it. The texts are
 * Ralph's own markdown, written in the admin area, so their headings are not
 * known at build time; a heading anchor the model adds is dropped.
 */

export const INVESTOR_SOURCE_PREFIX = "investor-";

/** The material texts the assistant reads, in the order the prompt prints them. */
export const INVESTOR_SOURCES = {
  overview: { title: "Spaarke in brief", href: "/investor#overview" },
  bio: { title: "About Ralph", href: "/investor#overview" },
  memo: { title: "The round", href: "/investor#round" },
  qa: { title: "Questions and answers", href: "/investor#ask" },
  deck_text: { title: "The deck", href: "/investor#overview" },
} as const;

export type InvestorSourceName = keyof typeof INVESTOR_SOURCES;

export function investorSourceSlug(name: InvestorSourceName): string {
  return `${INVESTOR_SOURCE_PREFIX}${name}`;
}

/** The source a citation slug names, or null. */
export function investorSource(slug: string): { name: InvestorSourceName; title: string; href: string } | null {
  if (!slug.startsWith(INVESTOR_SOURCE_PREFIX)) return null;
  const name = slug.slice(INVESTOR_SOURCE_PREFIX.length);
  if (!Object.hasOwn(INVESTOR_SOURCES, name)) return null;
  const s = INVESTOR_SOURCES[name as InvestorSourceName];
  return { name: name as InvestorSourceName, title: s.title, href: s.href };
}
