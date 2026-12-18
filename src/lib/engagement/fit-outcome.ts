import type { FitResult } from "@/lib/engagement/fit-score";
import type { FitAnswers } from "@/lib/market/investor-answers";

/**
 * What a participant sees after the fit questions (Ralph's brief v02,
 * 2026-12-16): one of four results, or a neutral one when there is not yet
 * enough to go on, worded as an invitation, never a score or a rejection.
 * The assessment picks the result; the participant's own answers pick the
 * alignment lines and the next steps, so every statement is one their
 * answers support. Pure and free of storage, so the server builds it and the
 * browser only renders it; the score itself never leaves the server.
 */

export type FitTier = "strong" | "promising" | "explore" | "different" | "insufficient";

export type FitLink = { label: string; href: string };

export type FitOutcome = {
  tier: FitTier;
  headline: string;
  intro: string;
  /** "Where we align", "Suggested areas to explore" or "Other ways to engage". */
  listTitle?: string;
  items: string[];
  /** One line after the list, such as what we could explore together. */
  note?: string;
  primary?: FitLink;
  secondary?: FitLink;
  /** The different-time result offers the opt-in to updates in place of a link. */
  stayConnected?: boolean;
  footnote: string;
};

const ROUTES = {
  meet: "/investor/meet",
  thesis: "/investor/thesis",
  lab: "/investor/lab",
  economics: "/investor/lab?report=capital-requirements",
  plan: "/investor/plan",
  home: "/investor",
};

const uniq = (xs: string[]) => [...new Set(xs)];

/** The alignment lines the answers support, strongest first. */
function alignLines(a: FitAnswers): string[] {
  const out: string[] = [];
  const t = a.interests ?? [];
  if (t.includes("ai_transformation") || t.includes("services_as_software")) out.push("Conviction in technology-led professional services");
  if (a.model === "strong") out.push("Alignment with long-duration managed operating relationships");
  else if (a.model === "interested") out.push("Interest in technology-enabled operating businesses");
  if (t.includes("mso_recurring")) out.push("Interest in recurring revenue and long-duration relationships");
  if (t.includes("business_of_law")) out.push("Shared view of the transformation of the business of law");
  if (t.includes("enterprise_ip")) out.push("Interest in enterprise technology and reusable intellectual property");
  if (a.growth === "capital_efficient" || a.growth === "balanced" || t.includes("capital_efficient")) out.push("Shared perspective on capital-efficient growth");
  else if (a.growth === "milestone") out.push("Shared preference for milestone-driven capital deployment");
  const c = a.contribution ?? [];
  if (c.some((x) => x !== "financial_only")) out.push("Experience and relationships that could help build the business");
  return uniq(out).slice(0, 4);
}

/** What is worth talking through, from the answers; the brief's three when nothing narrows it. */
function exploreLines(a: FitAnswers): string[] {
  const out: string[] = [];
  if (a.model === "open" || a.model === "pure_play" || !a.model) out.push("Services as Software and Firm-MSO economics", "Technology-led enterprise operating leverage");
  if (a.growth === "accelerated" || a.growth === "opportunity" || !a.growth) out.push("Capital productivity and financial sustainability");
  if (a.interests?.includes("evaluating")) out.push("How the investment thesis fits your focus");
  const list = uniq(out);
  return list.length ? list.slice(0, 4) : ["Services as Software and Firm-MSO economics", "Technology-led enterprise operating leverage", "Capital productivity and financial sustainability"];
}

/**
 * The next steps the person asked for, in order of priority: a meeting or
 * terms to the contact page, economics to the financial analysis, the
 * technology to the operating model, growth to the Scenario Lab. Never a
 * claim that a meeting is booked.
 */
function askedLinks(a: FitAnswers, lab: boolean): FitLink[] {
  const n = a.next ?? [];
  const out: FitLink[] = [];
  if (n.includes("terms") || n.includes("lead_participate")) out.push({ label: "Discuss the investment terms", href: ROUTES.meet });
  else if (n.includes("conversation")) out.push({ label: "Meet the founding team", href: ROUTES.meet });
  if (n.includes("financial_model")) out.push({ label: "Explore the investment economics", href: lab ? ROUTES.economics : ROUTES.plan });
  if (n.includes("technology")) out.push({ label: "Understand the operating model", href: ROUTES.thesis });
  if (lab && a.growth) out.push({ label: "Build your own scenario", href: ROUTES.lab });
  return out;
}

/** The first two links: what they asked for first, then the result's own suggestions. */
function pick(asked: FitLink[], defaults: FitLink[]): { primary?: FitLink; secondary?: FitLink } {
  const seen = new Set<string>();
  const all = [...asked, ...defaults].filter((l) => !seen.has(l.href) && seen.add(l.href));
  return { primary: all[0], secondary: all[1] };
}

const FOOTNOTE = "Based on your responses. An invitation to explore, not an investment determination. Your investor workspace remains open.";

/** The outcome for an assessed questionnaire. `lab` says whether the workspace has the Scenario Lab (features.ts). */
export function fitOutcome(a: FitAnswers, result: Pick<FitResult, "band" | "timing">, lab = true): FitOutcome {
  const asked = askedLinks(a, lab);
  const meet = { label: "Have a conversation", href: ROUTES.meet };
  const more = { label: "Continue exploring", href: ROUTES.home };
  const economics = { label: "Explore the investment economics", href: lab ? ROUTES.economics : ROUTES.plan };
  switch (result.band) {
    case "strong":
      return {
        tier: "strong",
        headline: "A strong foundation for an investment relationship.",
        intro: "Your investment perspective appears closely aligned with Spaarke's business model, economic thesis and approach to building enterprise value.",
        listTitle: "Where we align",
        items: alignLines(a),
        note: "Explore together: investment economics, capitalization strategy and a potential long-term relationship.",
        ...pick(asked, [{ label: "Meet the founding team", href: ROUTES.meet }, { label: "Explore the investment case", href: ROUTES.thesis }]),
        footnote: FOOTNOTE,
      };
    case "promising":
      return {
        tier: "promising",
        headline: "A promising fit.",
        intro: "Your responses suggest several areas of alignment between your investment interests and the Spaarke opportunity.",
        listTitle: "Where we align",
        items: alignLines(a),
        note: "Explore together: Firm-MSO economics, operating leverage and the proposed investment structure.",
        ...pick(asked, [economics, meet]),
        footnote: FOOTNOTE,
      };
    case "explore":
      return {
        tier: "explore",
        headline: "An opportunity worth exploring further.",
        intro: "There are areas of shared interest, although aspects of Spaarke's operating model or investment strategy may warrant further discussion.",
        listTitle: "Suggested areas to explore",
        items: exploreLines(a),
        note: "Choose the next step that best fits your evaluation.",
        ...pick(asked, [lab ? { label: "Build your own scenario", href: ROUTES.lab } : economics, more]),
        footnote: FOOTNOTE,
      };
    case "different":
      return {
        tier: "different",
        headline: "Perhaps a different opportunity or time.",
        intro: result.timing
          ? "Our current round is an early-stage investment, so it may not match your focus on later stages today. There may still be a basis for a valuable relationship as Spaarke grows."
          : "Our current investment opportunity may not closely match your investment focus or timing. There may still be a basis for a valuable strategic relationship.",
        listTitle: "Other ways to engage",
        items: ["Share market perspectives or potential commercial introductions", "Reconnect as Spaarke develops"],
        note: "Your workspace remains available regardless of the result.",
        stayConnected: true,
        secondary: more,
        footnote: FOOTNOTE,
      };
    default:
      return {
        tier: "insufficient",
        headline: "Continue exploring the Spaarke opportunity.",
        intro: "There is not yet enough information to assess our potential alignment. Answering the business model and growth questions helps most. Every question stays optional.",
        items: [],
        ...pick(asked, [{ label: "Explore the investment case", href: ROUTES.thesis }, more]),
        footnote: "Your investor workspace remains open.",
      };
  }
}
