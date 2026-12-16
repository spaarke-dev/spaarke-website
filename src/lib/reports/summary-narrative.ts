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
 */

export const SUMMARY_NARRATIVE_VERSION = "2";

export type NarrativeKey = "commercial" | "financial" | "member" | "unitEconomics" | "leverage" | "capital" | "investment" | "risks";

/** Each block's paragraph, with the canonical exhibit its card shows. */
export const SUMMARY_NARRATIVE: Record<NarrativeKey, { exhibitId: string; text: string }> = {
  commercial: {
    exhibitId: "summary.network",
    text: "Each Firm-MSO represents a long-term commercial relationship encompassing the agreed operating capabilities of a law firm, rather than an individual software subscription. As the network expands, Spaarke deploys its technology, intellectual property and operating expertise across a larger revenue base. Growth can come from both new members and expanded contracted capabilities.",
  },
  financial: {
    exhibitId: "scale.seasoned-margin",
    text: "Traditional services businesses grow largely by adding people. Spaarke's Services as Software model is designed to decouple revenue growth from proportional growth in delivery expenditure. Reusable technology, governed AI and engineered workflows create the opportunity for expanding margins. The investment thesis depends on converting technology-led productivity into realized operating earnings.",
  },
  member: {
    exhibitId: "member.value-capture",
    text: "The imperative for law firms is not simply to reduce costs, but to become technology-led legal services businesses. Through Managed Operating Capacity, members acquire capabilities they would otherwise need to finance, build and maintain themselves. The Value Capture Premium monetizes these capabilities, while the Capability Dividend enables members to scale, compete and earn differently.",
  },
  unitEconomics: {
    exhibitId: "mso.contract-year",
    text: "Capability-based pricing allows Spaarke to capture the economic value of improving service delivery rather than simply monetizing human effort. As technology replaces or augments manual processes, Spaarke can retain realized delivery efficiencies while members benefit from enhanced capabilities and operating capacity. Managed Capability Assurance is designed to protect service quality, capacity and access to human support as delivery evolves.",
  },
  leverage: {
    exhibitId: "finance.contribution-bridge",
    text: "Spaarke is designed to achieve operating leverage at two levels. Within each Firm-MSO, technology reduces the effort required to deliver contracted capabilities. Across the enterprise, a lean MSO operator leverages common technology, legal engineering, process expertise and shared services across a growing network. Dedicated Firm-MSO management limits the need for proportional expansion of central infrastructure.",
  },
  capital: {
    exhibitId: "summary.capital",
    text: "Our capitalization strategy is designed to establish a financially sustainable enterprise rather than a business dependent on successive funding rounds. Initial capital builds the reusable technology foundation, operating infrastructure and member network. The objective is for recurring operating contribution to fund continued growth, with future capital serving as an accelerator of expansion rather than a requirement for survival.",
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
