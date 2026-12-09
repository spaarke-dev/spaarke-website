import { model } from "@/content/home/r2";
import { approach } from "@/app/services/content";
import { whatIsMlo } from "@/content/mlo";
import {
  DESIGN_PARTNER_CONTRIBUTE,
  DESIGN_PARTNER_DESCRIPTION,
  DESIGN_PARTNER_RECEIVE,
} from "@/content/design-partners";

/**
 * "Working with Spaarke": how Spaarke is bought, how its fees work, and how an
 * engagement starts, for AI assistants to answer from.
 *
 * The articles are about legal operations, so commercial questions ("how does
 * pricing work?") used to get "ask the team" even where the site has a
 * published answer. This guide closes that gap for every route an assistant
 * reads Spaarke through:
 *
 * - /llms-full.txt, which the "Ask Claude / ChatGPT / Gemini" links point at
 *   (src/lib/llms-full.ts);
 * - the on-site Ask the Library assistant, as a cached block beside the index
 *   with its own citation targets (src/lib/insights/prompt.ts, citations.ts);
 * - the public MCP server at /mcp (src/lib/mcp/tools.ts).
 *
 * The text is assembled from the copy the pages themselves render (home, the
 * platform page's two ways to buy, /services and /design-partners), so a copy
 * change there reaches the assistants with the next build. Only sentences that
 * are live on a page belong here: the /services FAQ is drafted but hidden
 * (SHOW_FAQ in src/components/services/sections.tsx), so it is not used.
 *
 * Each section names the page section a reader should be sent to, which is
 * what an assistant cites.
 */

export const GUIDE_SLUG = "working-with-spaarke";
export const GUIDE_TITLE = "Working with Spaarke: ways to buy, how fees work, and getting started";
/** As a citation chip shows it. */
export const GUIDE_SHORT_TITLE = "Working with Spaarke";

export type GuideSection = {
  /** Stable id, used as the citation anchor by the on-site assistant. */
  anchor: string;
  heading: string;
  /** Site path of the page section the reader should open. */
  path: string;
  body: string;
};

/**
 * The one sentence here that no page states. Platform license prices are not
 * published, so the guide says so rather than leaving an assistant to guess.
 * Owner to confirm the wording.
 */
const PLATFORM_PRICE =
  "Spaarke does not publish platform license prices. The Spaarke team prices a license for each organization; book a conversation to get one.";

/** The fee terms, in the words the home page and /services use. */
const MLO_FEE =
  "a fixed or per-unit fee, benchmarked to fair market value and never tied to legal fees. Transition costs and funding arrangements are agreed in the business case.";

const [design, implement, operate] = approach.phases;

export const GUIDE_SECTIONS: GuideSection[] = [
  {
    anchor: "two-ways-to-work-with-spaarke",
    heading: model.waysTitle,
    path: "/platform#two-ways",
    body: model.ways.map((w) => `- ${w.title}: ${w.body} (${w.link.href})`).join("\n"),
  },
  {
    anchor: "how-fees-work",
    heading: "How fees work",
    path: "/services",
    body: [
      `- Managed Legal Operations: ${MLO_FEE}`,
      `- The platform on its own: ${PLATFORM_PRICE}`,
      `- Design partners: ${DESIGN_PARTNER_RECEIVE[DESIGN_PARTNER_RECEIVE.length - 1]} See the Design Partner Program below.`,
      "",
      "No page publishes a price list or a figure for a particular organization. A price, a quote or contract terms come from the Spaarke team.",
    ].join("\n"),
  },
  {
    anchor: "managed-legal-operations",
    heading: "What Managed Legal Operations is",
    path: "/services#what-is-mlo",
    body: [whatIsMlo.body.firm, `For legal departments: ${whatIsMlo.body.corporate}`].join("\n\n"),
  },
  {
    anchor: "getting-started",
    heading: "Getting started",
    path: "/services#approach",
    body: [
      `${approach.title} A Managed Legal Operations engagement runs in three phases:`,
      ...[design, implement, operate].map((p) => `- ${p.name} (${p.duration.toLowerCase()}): ${p.summary}`),
      "",
      `${approach.method.text} (${approach.method.link.href})`,
    ].join("\n"),
  },
  {
    anchor: "design-partner-program",
    heading: "Design Partner Program",
    path: "/design-partners",
    body: [
      DESIGN_PARTNER_DESCRIPTION,
      "",
      "Design partners contribute:",
      ...DESIGN_PARTNER_CONTRIBUTE.map((c) => `- ${c}`),
      "",
      "Design partners receive:",
      ...DESIGN_PARTNER_RECEIVE.map((r) => `- ${r}`),
      "",
      "Apply at /design-partners#apply. The Spaarke team reads every application and replies by email.",
    ].join("\n"),
  },
  {
    anchor: "talk-to-the-team",
    heading: "Talk to the Spaarke team",
    path: "/meet",
    body: "For a price or a quote for your organization, contract terms, service levels, security review and procurement paperwork, availability in your market, or a demo, book time with the Spaarke team at /meet.",
  },
];

export function guideSection(anchor: string): GuideSection | null {
  return GUIDE_SECTIONS.find((s) => s.anchor === anchor) ?? null;
}

/**
 * The guide as Markdown. `mark` decides what follows each heading: a full URL
 * for the MCP server and llms-full.txt, a citation marker for the on-site
 * assistant. Site paths in the body are made absolute with `site`.
 */
export function guideMarkdown(opts: {
  site: string;
  mark: (section: GuideSection) => string;
  headingLevel?: number;
}): string {
  const h = "#".repeat(opts.headingLevel ?? 2);
  const absolute = (text: string) => text.replace(/(^|[\s(])\/(?=[a-z])/g, `$1${opts.site}/`);
  return GUIDE_SECTIONS.map((s) => `${h} ${s.heading} ${opts.mark(s)}\n\n${absolute(s.body)}`).join("\n\n");
}
