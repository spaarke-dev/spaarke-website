import type { BandId } from "@/lib/engagement/fit-score";
import type { FitAnswers } from "@/lib/market/investor-answers";

/**
 * What a participant sees after the fit questions (Ralph, 2026-12-09): one of
 * three outcomes, worded as an invitation, never a score. The band from
 * `scoreFit` picks the outcome; the participant's own answers pick the lines
 * under it. Pure and free of storage, so the server builds it and the browser
 * only renders it; the score itself never leaves the server.
 */

export type FitTier = "promising" | "exploring" | "different";

export type FitOutcome = {
  tier: FitTier;
  headline: string;
  intro: string;
  /** "Where we align" or "Areas of mutual interest". */
  alignTitle?: string;
  align: string[];
  /** "Areas to explore", for the middle outcome. */
  explore: string[];
  /** A heading and a paragraph: what we could explore together, or other ways to engage. */
  note?: { title: string; text: string };
  /** A suggested place to look, with its link. */
  suggestion?: { title: string; text: string; link: { label: string; href: string } };
  primary?: { label: string; href: string };
  secondary?: { label: string; href: string };
  footnote: string;
};

const TIER: Record<BandId, FitTier> = { aligned: "promising", potential: "exploring", timing: "exploring", not: "different" };

const TECH = ["ai", "tech_services", "services_transformation", "mso"] as const;

/** The lines that speak to alignment and to what is worth talking through, from the answers. */
function lines(a: FitAnswers): { align: string[]; explore: string[] } {
  const align: string[] = [];
  const explore: string[] = [];
  const interests = a.interests ?? [];
  if (interests.some((o) => (TECH as readonly string[]).includes(o))) align.push("Interest in technology-enabled business models");
  if (interests.includes("legal_market")) align.push("Interest in legal market transformation and AI");
  if (interests.includes("exploring")) explore.push("How the opportunity fits your investment focus");
  if (a.comfort === "comfortable") align.push("Comfort with technology-led managed operations");
  else if (a.comfort === "questions" || a.comfort === "not_for_us") explore.push("How technology-led managed operations fit your investment approach");
  const stageFits = a.stage === "pre_seed" || a.stage === "seed" || a.stage === "any";
  const soon = a.timing === "month" || a.timing === "quarter";
  if (stageFits && soon) align.push("Investment stage and near-term availability");
  else if (stageFits) align.push("Investment stage");
  if (!stageFits || !soon) explore.push("Investment stage and timing");
  const involved = (a.objectives ?? []).some((o) => o !== "financial");
  if (involved) align.push("Potential strategic and operating involvement");
  return { align, explore };
}

/** The outcome for a scored questionnaire. */
export function fitOutcome(answers: FitAnswers, band: BandId, lab = true): FitOutcome {
  const tier = TIER[band];
  const { align, explore } = lines(answers);
  const talk = { label: "Let's have a conversation", href: "/investor/meet" };
  const more = { label: "Continue exploring", href: "/investor" };
  if (tier === "promising") {
    return {
      tier,
      headline: "A promising fit.",
      intro: "Your responses suggest there are several areas of alignment between your investment interests and the Spaarke opportunity.",
      alignTitle: "Where we align",
      align: align.length ? align : ["Interest in technology-enabled business models"],
      explore: [],
      note: {
        title: "What we could explore together",
        text: "Our capital structure, the Services as Software economics and the potential for a broader strategic relationship.",
      },
      primary: talk,
      secondary: more,
      footnote: "Based on your responses. An invitation to explore, not an investment determination.",
    };
  }
  if (tier === "exploring") {
    return {
      tier,
      headline: "Worth exploring further.",
      intro: "There are some interesting areas of alignment, along with a few aspects of the opportunity that may warrant further discussion.",
      alignTitle: "Areas of mutual interest",
      align,
      explore: explore.length ? explore : ["Investment stage and timing"],
      // The lab suggestion only when the workspace has the lab (features.ts).
      suggestion: lab
        ? {
            title: "Suggested exploration",
            text: "The Firm-MSO Economics and Five-Year Network models illustrate how Spaarke intends to translate technology-driven productivity into enterprise value.",
            link: { label: "Explore Scenario Lab", href: "/investor/lab" },
          }
        : undefined,
      primary: talk,
      footnote: "A conversation is always welcome.",
    };
  }
  return {
    tier,
    headline: "Perhaps a different opportunity or time.",
    intro:
      "Based on your responses, our current investment round may not closely match your investment focus or timing. That doesn't mean there isn't a basis for a valuable relationship.",
    align: [],
    explore: [],
    note: {
      title: "Other ways to engage",
      text: "We would welcome your perspectives on the market, potential strategic relationships or the opportunity to reconnect as Spaarke develops.",
    },
    // Staying connected starts on Let's Meet (Ralph, 2026-12-09).
    primary: { label: "Stay connected", href: "/investor/meet" },
    secondary: more,
    footnote: "Your investor workspace remains open to you.",
  };
}
