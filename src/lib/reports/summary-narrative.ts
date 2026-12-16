/**
 * "Why this matters" for the Executive Financial Summary: one approved
 * paragraph per exhibit on why its economics matter to the investment thesis.
 * Strategic interpretation, the same in every scenario; what the active
 * scenario actually shows stays in each card's headline and its "In this
 * scenario" text (executive-overview.ts), which state unfavorable outcomes
 * plainly. Copy is the owner's, supplied 2026-12-14
 * (Spaarke_Executive_Summary_Why_This_Matters.md), used verbatim; rewording
 * is a code change that bumps the version.
 *
 * Version 2 (the investor story, 2026-12-16): the owner's paragraphs move
 * with the story's cards. Unit economics sits on One Firm-MSO
 * (mso.contract-year), the Services as Software paragraph on The portfolio
 * (scale.seasoned-margin), operating leverage on The parent
 * (finance.contribution-bridge). "What has to be true" (capital.tornado) is a
 * draft for the owner's wording.
 *
 * Version 3 (the six pitch exhibits, 2026-12-16): the owner's paragraphs move
 * again. The long-term relationship paragraph sits on recurring revenue
 * (revenue.recurring), capability-based pricing on one Firm-MSO's payback
 * (mso.member-payback), Services as Software on revenue against delivery cost
 * (scale.revenue-delivery). The member paragraph is rewritten to the owner's
 * direction (cost savings, no upfront technology investment, long-term
 * capabilities for margin and growth) on the member value waterfall, and the
 * economics of growth (member.scale-economics) is new: both are drafts for the
 * owner's wording.
 */

export const SUMMARY_NARRATIVE_VERSION = "4";

export type NarrativeKey = "commercial" | "financial" | "member" | "unitEconomics" | "leverage" | "capital" | "investment" | "risks" | "growth";

/** Each block's paragraph, with the canonical exhibit its card shows. */
export const SUMMARY_NARRATIVE: Record<NarrativeKey, { exhibitId: string; text: string }> = {
  commercial: {
    exhibitId: "revenue.recurring",
    // Owner wording, 2026-12-16; paragraphs are separated by a blank line.
    text: [
      "Spaarke establishes long-term, integrated operating relationships rather than selling individual software subscriptions or transactional services. Each Firm-MSO represents a significant recurring revenue commitment, with contemplated service agreements of 10\u201315 years or longer, supporting revenue durability and long-term economic value.",
      "Growth is driven by both the addition of new members and the expansion of operating capabilities within existing members. Spaarke leverages its shared technology, intellectual property and operating expertise across an expanding network, creating the potential for increasing revenue without a proportional increase in central operating costs.",
      "Contracted recurring revenue (CRR) provides forward visibility into the revenue base, while activated recurring revenue (ARR) reflects operating relationships already generating recurring fees. The difference represents the opportunity to convert existing commercial commitments into operating revenue.",
    ].join("\n\n"),
  },
  financial: {
    exhibitId: "scale.revenue-delivery",
    // Owner wording, 2026-12-16.
    text: [
      "Traditional services businesses scale primarily through the addition of human resources. Spaarke\u2019s Services as Software model is designed to change that relationship by increasingly delivering operating capabilities through reusable technology, AI, legal engineering and shared expertise.",
      "Capability-based pricing enables Spaarke to capture the economic value of these delivery improvements rather than reducing revenue as human effort declines. Members benefit from enhanced capabilities, while Spaarke benefits from improving delivery economics.",
      "This creates two sources of operating leverage: expanding profitability within each Firm-MSO and the ability to support a growing network without a proportional increase in central infrastructure and resources. Together, these underpin the potential for sustained enterprise margin expansion.",
    ].join("\n\n"),
  },
  member: {
    exhibitId: "member.value-waterfall",
    // Owner wording, 2026-12-16.
    text: [
      "The fundamental member value proposition is not simply to operate at a lower cost, but to operate with capabilities that would otherwise require significant investment, expertise and organizational change.",
      "Through the Managed Legal Operations model, operating efficiencies create the opportunity to reduce existing expenditure while funding enhanced capabilities through the Value Capture Premium. The member gains access to enterprise technology, AI and legal engineering without having to build and maintain that infrastructure independently.",
      "The greater strategic opportunity is the Capability Dividend: the ability to improve productivity, expand operating capacity, enhance client services and strengthen practice profitability. As these capabilities advance, the economic value realized by the member can extend well beyond the initial cost savings.",
    ].join("\n\n"),
  },
  unitEconomics: {
    exhibitId: "mso.member-payback",
    // Owner wording, 2026-12-16.
    text: [
      "Unlike conventional customer acquisition, each new Firm-MSO establishes a long-term operating relationship with substantial contracted recurring revenue. The initial member investment establishes the foundation for years of recurring economic contribution.",
      "As technology, AI and legal engineering improve delivery economics, Spaarke can realize increasing margins while members benefit from enhanced capabilities and operating efficiency.",
      "Short investment recovery periods allow Spaarke to redeploy capital into establishing additional Firm-MSOs, creating the potential for increasingly self-funded growth and reduced dependence on external capital.",
    ].join("\n\n"),
  },
  leverage: {
    exhibitId: "finance.contribution-bridge",
    text: "Spaarke is designed to achieve operating leverage at two levels. Within each Firm-MSO, technology reduces the effort required to deliver contracted capabilities. Across the enterprise, a lean MSO operator leverages common technology, legal engineering, process expertise and shared services across a growing network. Dedicated Firm-MSO management limits the need for proportional expansion of central infrastructure.",
  },
  capital: {
    exhibitId: "summary.capital",
    // Owner wording, 2026-12-16.
    text: [
      "Spaarke's capitalization strategy is designed to establish a financially sustainable enterprise rather than a business dependent on successive funding rounds. Long-term contracted revenue, rapid member investment recovery and expanding operating margins are the foundations of this approach.",
      "The combination of repeatable member economics and shared enterprise capabilities creates the potential to reinvest operating cash flow into expanding the network, further strengthening the economics of the business.",
      "Additional investment can then be evaluated against the incremental growth it enables, rather than simply extending the operating runway. The objective is to maximize capital productivity while maintaining appropriate financial resilience.",
    ].join("\n\n"),
  },
  growth: {
    exhibitId: "member.scale-economics",
    // Owner wording, 2026-12-16.
    text: [
      "One of the fundamental challenges of growing a legal practice is that operating costs tend to increase alongside operating demand. This creates a structural constraint on profitability, investment capacity and growth.",
      "Spaarke's Managed Legal Operations model is designed to change that relationship. Technology, AI, engineered workflows and shared expertise enable members to support greater operating demand without a proportional increase in operating expenditure.",
      "For members, this creates the potential for expanding practice margins and greater competitive flexibility. For Spaarke, it strengthens the long-term value of the commercial relationship and creates opportunities to provide additional operating capabilities as member requirements evolve.",
    ].join("\n\n"),
  },
  risks: {
    exhibitId: "capital.tornado",
    text: "The plan rests on a small number of assumptions: how quickly technology-led transformation reduces delivery cost, how fast Firm-MSOs launch and go live, and how promptly members pay. Each is set out in the Scenario Lab, where it can be tested on its own or together with the others. The sensitivities show how much room the initial funding leaves if several of them fall short together.",
  },
  investment: {
    exhibitId: "summary.investment",
    text: "Spaarke's enterprise value thesis rests on recurring contractual revenue, proprietary technology, expanding operating margins and a scalable network of managed operating entities. Together, these attributes are intended to create greater earnings potential and defensibility than conventional labor-led services businesses. Investment value ultimately depends on the realization of these operating economics.",
  },
};

/**
 * Block 07's availability line for audiences without the valuation exhibits.
 * Valuation, capitalization and return analysis is staff-only today and not
 * released to investors in diligence, so this is the "planned" wording.
 */
export const VALUATION_AVAILABILITY = "Detailed valuation, capitalization and investment return analysis is planned for a subsequent release.";
