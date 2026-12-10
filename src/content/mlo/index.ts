/**
 * Managed Legal Operations copy shared by the home page and /services
 * (2026-12-03). One source, so the two pages say the same thing.
 *
 * Every audience-dependent field is ByAudience<T>; the site-wide Law Firm |
 * Corporate switch picks one. Network firms are "members"; "partners" are a
 * firm's own partners.
 *
 * Wording rules for this file:
 *  - Never say Spaarke owns the MSO; never "captive" (the copy guard checks).
 *  - The fee is fixed, per-unit or cost-plus, never a share of legal fees.
 *  - "No upfront technology implementation" always travels with "long-term
 *    service agreement"; the agreement length is never stated.
 *  - No member equity on public pages (owner, 2026-12-08); it belongs in the
 *    private engagement.
 *  - Never "funded by Spaarke", "no upfront investment" or "upgrades at no
 *    extra charge": use TRANSITION_TERMS.
 *  - Corporate copy has no dedicated-entity statement and no "lawyer-owned".
 * Run `npm run voice:lint -- src/content/mlo/index.ts` after editing.
 */
import type { ByAudience } from "@/components/services/audience-types";

/** The sentence that goes wherever the MSO structure is explained. */
export const LINE_WE_HOLD = "The MSO does not practice law, share in your legal fees, or direct legal judgment.";

/** The AI-training line, used everywhere the site speaks to it. */
export const AI_TRAINING_LINE =
  "Your confidential and proprietary information stays protected, and is never used to train AI models.";

/** Next to every estimate figure. */
export const ESTIMATE_NOTE = "Illustrative estimate based on representative assumptions, not a forecast.";

/**
 * Who pays for the move (owner, 2026-12-08): never "funded by Spaarke", "no
 * upfront investment" or "upgrades at no extra charge". The estimates leave
 * transition costs out and say so.
 */
export const TRANSITION_TERMS = "Transition costs and funding arrangements are agreed in the business case.";

export const CONTACT_MLO = "/contact?reason=mlo";

/* ------------------------------------------------------------------ */
/* Why you should care (the pressures)                                 */
/* ------------------------------------------------------------------ */

export type Pressure = {
  title: string;
  line: string;
  /** The evidence, without its sources. */
  proof: string;
  /** The sources, as cited. */
  source: string;
};

export const whyCare = {
  id: "why-care",
  eyebrow: "Why you should care",
  title: {
    firm: "The economics of a law practice are changing faster than its operating model.",
    corporate: "The business now expects legal to be faster, closer and cheaper, and technology is the reason.",
  } satisfies ByAudience<string>,
  pressures: {
    firm: [
      {
        title: "Clients are repricing legal work.",
        line: "Hours are still the default unit, but buyers expect fixed prices and a share of AI’s efficiency.",
        proof:
          "About 90% of legal dollars still flow through hourly rates, yet departments expect hourly work to fall from 72% to 44% within two to three years.",
        source: "Thomson Reuters Institute and Georgetown Law, 2026; Deloitte Legal, 2026",
      },
      {
        title: "AI-native competitors are setting a new bar.",
        line: "Attorneys have adopted AI quickly, and funded entrants are building firms around it.",
        proof:
          "70% of law-firm attorneys use AI at least weekly. Venture funding for legal technology passed $4B in 2025, nearly double 2024.",
        source: "Law360 Pulse, March 2026; Crunchbase News, February 2026",
      },
      {
        title: "Technology now costs more than a small firm can fund or connect.",
        line: "Spending is rising faster than integration.",
        proof: "Law firm technology spending rose 9.7% in 2025.",
        source: "Thomson Reuters Institute and Georgetown Law, 2026",
      },
      {
        title: "Partners are running a business they did not train for.",
        line: "Time goes to systems and administration, not clients.",
        proof: "Entering the same data in several systems is the non-billable task midsize firms report most, named by 40%.",
        source: "Actionstep, 2025 US Midsize Law Firm Priorities Report; vendor survey",
      },
    ],
    corporate: [
      {
        title: "The business wants to handle routine legal work itself.",
        line: "NDAs and standard agreements wait in queue, and business teams increasingly ask for self-service.",
        proof: "56% of legal teams take a week or more to close standard contracts such as NDAs.",
        source: "SpotDraft 2025 Contract Efficiency Benchmarking Survey, 115 in-house legal departments; vendor-sourced",
      },
      {
        title: "The business expects legal to be closer and quicker.",
        line: "General counsel and the C-suite disagree about legal’s contribution.",
        proof:
          "86% of general counsel say their department contributes significantly to company goals; 17% of C-suite executives agree.",
        source: "Thomson Reuters Institute, 2026 State of the Corporate Law Department Report",
      },
      {
        title: "Business and finance are asking why outside counsel is needed.",
        line: "AI makes more work viable in house, and buyers are pressing on price.",
        proof:
          "64% of in-house teams expect to rely less on outside counsel because of generative AI, and 50% expect lower outside counsel costs.",
        source: "ACC and Everlaw, 2025",
      },
      {
        title: "Headcount is flat while work rises.",
        line: "Teams are asked to do more with the same people.",
        proof:
          "63% of chief legal officers expect headcount to stay level; the most common response to rising work is asking existing staff to do more, at 39%.",
        source: "ACC, 2026; CLOC, 2025",
      },
    ],
  } satisfies ByAudience<Pressure[]>,
  close: {
    firm: "Each pressure traces to the same cause: technology has changed what clients expect and what competitors can deliver.",
    corporate:
      "Each pressure traces to the same cause: technology has changed what the business expects from legal, and how legal has to work.",
  } satisfies ByAudience<string>,
};

/* ------------------------------------------------------------------ */
/* How Spaarke solves it                                               */
/* ------------------------------------------------------------------ */

export type SolutionRow = { pressure: string; how: string; get: string };

export const solves = {
  id: "how-spaarke-solves-it",
  eyebrow: { home: "How Spaarke solves it", services: "How Managed Legal Operations solves it" },
  title: "Technology drives the redesign. People and process follow.",
  columns: { pressure: "The pressure", how: "How Spaarke solves it", get: "What you get" },
  rows: {
    firm: [
      {
        pressure: "Clients are repricing legal work",
        how: "One platform and AI redesign how each matter is delivered, so fixed and alternative fees can be priced against a lower cost to deliver.",
        get: "Lower cost per unit of work, and room to price on value.",
      },
      {
        pressure: "AI-native competitors",
        how: "Spaarke builds and operates the platform and AI inside the tools your lawyers already use, with the AI model you choose.",
        get: "Larger-firm technology, with no upfront technology implementation, under a long-term service agreement.",
      },
      {
        pressure: "Technology cost and complexity",
        how: "One system of record in place of a stack of tools reconciled by hand.",
        get: "Less re-keying, fewer vendors and a single record of the work.",
      },
      {
        pressure: "Running a business",
        how: "The operations team in your dedicated MSO runs finance and billing, IT and security, HR and vendors.",
        get: "Partners spend their time practicing law, not running the business.",
      },
    ],
    corporate: [
      {
        pressure: "The business wants to handle routine work itself",
        how: "Request intake and playbooks let the business handle routine work, such as NDAs and standard agreements, within rules legal sets. Anything outside them routes to your lawyers.",
        get: "Faster for the business; your lawyers focus on judgment.",
      },
      {
        pressure: "The business expects legal to be closer and quicker",
        how: "One record of matters, requests, documents and spend that the business can see: status, risk and spend without filing a ticket.",
        get: "Legal that is visible and responsive.",
      },
      {
        pressure: "Business and finance question outside counsel",
        how: "AI and an operations team bring appropriate work in house, and spend and performance data show what outside counsel does and costs.",
        get: "Lower cost, more done in house and control of outside counsel spend.",
      },
      {
        pressure: "Headcount is flat",
        how: "The operations team and platform add capacity without adding headcount.",
        get: "More done with the same team.",
      },
    ],
  } satisfies ByAudience<SolutionRow[]>,
};

/* ------------------------------------------------------------------ */
/* The model                                                           */
/* ------------------------------------------------------------------ */

export const mloModel = {
  id: "model",
  eyebrow: "The model",
  title: {
    firm: "Your firm practices law. Spaarke manages the agreed business operations.",
    corporate: "Your legal team keeps judgment and control. Spaarke manages the agreed operations.",
  } satisfies ByAudience<string>,
  sub: {
    firm: "A dedicated MSO, run on one platform, under a long-term service agreement.",
    corporate:
      "One platform and an operations team, under a governed service agreement. It can run in your own Microsoft environment.",
  } satisfies ByAudience<string>,
  stepsTitle: "How it works",
  steps: {
    firm: [
      "You sign a long-term service agreement. No upfront technology implementation.",
      "A dedicated MSO delivers your operations on the Spaarke platform. Your existing operations staff can move into it, and you have a say in the services and service levels.",
      "You pay a fixed or per-unit fee. It is never a share of your legal fees.",
    ],
    corporate: [
      "Legal sets the rules: playbooks, approval limits, what the business may do itself.",
      "Spaarke’s platform and operations team run intake, matters, contracts, spend and reporting inside those rules.",
      "Anything outside the rules routes to your lawyers. You pay a fixed or per-unit fee, with no upfront technology implementation, under a long-term service agreement.",
    ],
  } satisfies ByAudience<string[]>,
  table: {
    firm: {
      stays: "Stays with your firm",
      runs: "Run by Spaarke, through your dedicated MSO",
      rows: [
        ["Legal judgment and advice", "Technology and AI"],
        ["Client relationships and engagements", "Intake, matters and documents"],
        ["Ownership and control of the firm: 100% lawyer-owned", "Finance, billing and collections processing"],
        ["Supervision of legal work, privilege and professional responsibility", "IT, security, HR and vendors"],
        ["Pricing decisions for clients", "Reporting and performance"],
      ],
    },
    corporate: {
      stays: "Stays with your legal team",
      runs: "Run by Spaarke",
      rows: [
        ["Legal judgment and advice", "Legal operations"],
        ["Privilege and the rules for self-service", "Request intake and self-service for routine work"],
        ["Outside counsel relationships and decisions", "Matters, spend and outside counsel reporting"],
        ["Company data decisions", "Contract operations"],
        ["Policies and playbooks", "Platform, AI and reporting"],
      ],
    },
  } satisfies ByAudience<{ stays: string; runs: string; rows: [string, string][] }>,
  /** Firm only: the corporate model does not explain the MSO structure. */
  lineTitle: "The line we hold",
  line: LINE_WE_HOLD,
  dataTitle: "Your data, your knowledge",
  data: {
    firm: [
      "Client data stays segregated in your environment.",
      "Your firm’s practices, standards and proprietary processes stay yours.",
      `General methods that work across the network improve the platform for everyone. ${AI_TRAINING_LINE}`,
    ],
    corporate: [
      "Company data stays segregated in your environment.",
      "Your department’s playbooks, standards and processes stay yours.",
      `General methods that work across the network improve the platform for everyone. ${AI_TRAINING_LINE}`,
    ],
  } satisfies ByAudience<string[]>,
  /** Firm only, with the structure diagram. */
  operator: {
    title: "One operator, many firms",
    body: "Spaarke operates the platform for every member. Each firm has its own dedicated MSO, and the platform gets better with each one.",
  },
};

/* ------------------------------------------------------------------ */
/* Website v4 (revision brief, 2026-12-08)                             */
/* ------------------------------------------------------------------ */

export type Evidence = {
  force: string;
  figure: string;
  text: string;
  source: { label: string; url: string; date: string; vendor?: boolean };
};

/**
 * Home, law firm view: one figure per force, each checked at its primary
 * source on 2026-12-08 (C:\code_files\spaarke-research\2026-12-website-v4).
 * In place of the four pressure cards.
 */
export const evidenceBand = {
  eyebrow: "The changing economics of law",
  title: "Change your cost of delivery before the market changes your price.",
  intro:
    "Clients expect value. AI-native competitors are changing how legal work is delivered. Independent firms need the operating infrastructure to compete.",
  items: [
    {
      force: "Pricing",
      figure: "72% → 44%",
      text: "Legal leaders expect the share of work billed by the hour to fall from 72% to 44% within two to three years.",
      source: {
        label: "Deloitte Legal, The AI Imperative",
        url: "https://www.deloitte.com/uk/en/about/press-room/ai-set-to-reshape-legal-work-law-firm-pricing-and-legal-careers.html",
        date: "July 2026",
      },
    },
    {
      force: "Capacity",
      figure: "40%",
      text: "Entering the same data in several systems is the non-billable task midsize firms report most, named by 40%.",
      source: {
        label: "Actionstep, 2025 US Midsize Law Firm Priorities Report",
        url: "https://www.lawnext.com/2025/04/midsized-law-firms-increasingly-see-ai-and-interconnected-technology-as-critical-for-future-success-new-survey-finds.html",
        date: "April 2025",
        vendor: true,
      },
    },
    {
      force: "Competition",
      figure: "$4B+",
      text: "Venture funding for legal technology passed $4 billion in 2025, nearly double the $2.2 billion of 2024.",
      source: {
        label: "Crunchbase News",
        url: "https://news.crunchbase.com/?p=93100",
        date: "February 2026",
      },
    },
  ] satisfies Evidence[],
  cta: { label: "Explore the economics", href: "#financial-opportunity" },
};

/**
 * Home, corporate view: a conceptual chart (demand rises, capacity stays
 * level) with two checked figures, in place of the four pressure cards.
 */
export const capacityGap = {
  eyebrow: "The capacity gap",
  title: "The business expects more from legal. The budget cannot always follow.",
  chart: {
    label: "Conceptual chart: demand on legal rises over time while capacity stays level, and the gap between them widens.",
    demand: "Demand",
    capacity: "Capacity",
    gap: "The gap",
    note: "Conceptual, not market data.",
  },
  items: [
    {
      force: "Capacity",
      figure: "63%",
      text: "of chief legal officers expect headcount to stay level.",
      source: {
        label: "ACC, 2026 Chief Legal Officers Survey",
        url: "https://www.acc.com/sites/default/files/2026-01/2026-ACC-Chief-Legal-Officers-Survey-Key-Findings.pdf",
        date: "January 2026",
      },
    },
    {
      force: "Demand",
      figure: "39%",
      text: "answer growing demand by asking existing legal teams to do more, the most common response.",
      source: {
        label: "CLOC, 2025 State of the Industry Report",
        url: "https://cloc.org/wp-content/uploads/2025/02/2025-CLOC-2025-SOTI-Report.pdf",
        date: "February 2025",
      },
    },
  ] satisfies Evidence[],
  cta: { label: "Explore capacity and budget economics", href: "#financial-opportunity" },
};

/**
 * Services as software (brief, page 6): the difference in who does what,
 * shown by default. The pressure-by-pressure table opens below it.
 */
export const serviceModel = {
  title: "Spaarke delivers the service, not only the software.",
  options: [
    {
      kicker: "Software as a Service",
      title: "Buy the tools",
      body: {
        firm: "The firm buys, integrates and manages the technology, and owns the transformation.",
        corporate: "The department buys, integrates and manages the technology, and owns the transformation.",
      } satisfies ByAudience<string>,
      duties: {
        firm: ["Your firm selects and connects the tools.", "Your staff configure and maintain them.", "Adoption and results are yours to deliver."],
        corporate: [
          "Your department selects and connects the tools.",
          "Your team configures and maintains them.",
          "Adoption and results are yours to deliver.",
        ],
      } satisfies ByAudience<string[]>,
      primary: false,
    },
    {
      kicker: "Services as Software",
      title: "Change the economics of the work",
      body: {
        firm: "Spaarke combines its own technology, process engineering and managed operations to deliver the services you agree.",
        corporate: "Spaarke combines its own technology, process engineering and managed operations to deliver the services you agree.",
      } satisfies ByAudience<string>,
      duties: {
        firm: [
          "Spaarke builds and runs the platform.",
          "Legal engineers redesign each process with your team.",
          "An operations team delivers the agreed services at agreed levels. Your lawyers keep every legal judgment.",
        ],
        corporate: [
          "Spaarke builds and runs the platform.",
          "Legal engineers redesign each process with your team.",
          "An operations team delivers the agreed services at agreed levels. Your lawyers keep every legal judgment.",
        ],
      } satisfies ByAudience<string[]>,
      primary: true,
    },
  ],
  more: "Explore responsibilities by pressure",
};

/**
 * "How the model works" (owner, 2026-12-08: practice first, with the model
 * in detail behind a panel that also introduces private access to the member
 * scenarios). Opened from the model section on the home page and /services.
 */
export const modelDetail = {
  open: "How the model works",
  title: {
    firm: "How the model works",
    corporate: "How the service arrangement works",
  } satisfies ByAudience<string>,
  intro: {
    firm: "Three parties, each with its own role: your independent firm, a dedicated Management Services Organization (MSO) that runs the agreed operations, and Spaarke as the operator behind it.",
    corporate:
      "Two parties under a service agreement: your legal department, which keeps judgment and control, and Spaarke, which manages the agreed operations.",
  } satisfies ByAudience<string>,
  points: {
    firm: [
      {
        title: "Decisions that stay with the firm",
        body: "Legal judgment, client relationships, pricing for clients, supervision of legal work and ownership of the firm.",
      },
      {
        title: "Local management",
        body: "Your MSO has its own management team for your operations, with services and service levels agreed with your firm.",
      },
      {
        title: "Client confidentiality",
        body: `Client data stays segregated in your environment, and access follows your firm’s rules. ${AI_TRAINING_LINE}`,
      },
    ],
    corporate: [
      {
        title: "Decisions that stay with legal",
        body: "Legal judgment, privilege, the rules for self-service, outside counsel decisions and company data decisions.",
      },
      {
        title: "Who manages your operations",
        body: "A named Spaarke team runs the agreed operations, with services and service levels set in the agreement.",
      },
      {
        title: "Confidentiality",
        body: `Company data stays segregated in your environment, and can run in your own Microsoft environment. ${AI_TRAINING_LINE}`,
      },
    ],
  } satisfies ByAudience<{ title: string; body: string }[]>,
  /** Ownership and contracted services, labeled separately (brief, page 7). */
  labels: {
    ownership: "Ownership: your firm stays 100% lawyer-owned.",
    services: "Contracted services: the MSO provides the agreed business operations under a long-term service agreement.",
  },
  access: {
    firm: {
      title: "Run the numbers for your firm",
      body: "Firms in conversation with Spaarke get private access to the member scenarios: the same model with your own figures, phased transition and terms.",
      cta: { label: "Ask for private access", href: "/contact?reason=mlo&from=model-detail" },
    },
    corporate: {
      title: "Build the case for your department",
      body: "We work through your volumes, spend and service levels with you, privately, before anything is agreed.",
      cta: { label: "Develop your business case", href: "/contact?reason=mlo&from=model-detail" },
    },
  } satisfies ByAudience<{ title: string; body: string; cta: { label: string; href: string } }>,
};

export type TransitionBar = { label: string; from: number; to: number };
export type TransitionTrack = { name: string; bars: TransitionBar[] };

/**
 * The transition (brief, page 11): three tracks over ten months. Indicative
 * only; the owner is to confirm the durations. Corporate omits entity
 * formation.
 */
export const transition = {
  eyebrow: "The transition",
  title: {
    firm: "A different business structure. The same firm.",
    corporate: "A different operating model. The same legal team.",
  } satisfies ByAudience<string>,
  intro: {
    firm: "No big-bang implementation. Work moves in stages, each when it passes a readiness gate, while your existing relationships stay in place where they can.",
    corporate:
      "No big-bang implementation. Work moves in stages, each when it passes a readiness gate, inside the rules your legal team sets.",
  } satisfies ByAudience<string>,
  months: 10,
  tracks: {
    firm: [
      {
        name: "Entity and commercial",
        bars: [
          { label: "Business case and terms", from: 1, to: 2 },
          { label: "MSO formed, service agreement signed", from: 3, to: 4 },
        ],
      },
      {
        name: "People and operations",
        bars: [
          { label: "Roles and employment agreed", from: 2, to: 4 },
          { label: "Operations move in stages", from: 5, to: 8 },
          { label: "Agreed service levels", from: 9, to: 10 },
        ],
      },
      {
        name: "Technology and process",
        bars: [
          { label: "Processes mapped", from: 1, to: 2 },
          { label: "Platform set up and tested", from: 3, to: 5 },
          { label: "Work moves by readiness gate", from: 6, to: 10 },
        ],
      },
    ],
    corporate: [
      {
        name: "Agreement and governance",
        bars: [
          { label: "Business case and terms", from: 1, to: 2 },
          { label: "Service agreement and rules for self-service", from: 3, to: 4 },
        ],
      },
      {
        name: "People and operations",
        bars: [
          { label: "Roles agreed", from: 2, to: 4 },
          { label: "Operations move in stages", from: 5, to: 8 },
          { label: "Agreed service levels", from: 9, to: 10 },
        ],
      },
      {
        name: "Technology and process",
        bars: [
          { label: "Processes mapped", from: 1, to: 2 },
          { label: "Platform set up and tested", from: 3, to: 5 },
          { label: "Work moves by readiness gate", from: 6, to: 10 },
        ],
      },
    ],
  } satisfies ByAudience<TransitionTrack[]>,
  stays: {
    firm: [
      ["What stays", "Your clients, your lawyers, your name and ownership of the firm."],
      ["What changes", "Who runs the agreed operations, and the platform they run on."],
      ["What it costs", TRANSITION_TERMS],
    ],
    corporate: [
      ["What stays", "Your lawyers, your decisions and your outside counsel relationships."],
      ["What changes", "Who runs the agreed operations, and the platform they run on."],
      ["What it costs", TRANSITION_TERMS],
    ],
  } satisfies ByAudience<[string, string][]>,
  note: "Indicative timeline, not a commitment. Roles, employment, testing and readiness gates are agreed with you.",
};

/* ------------------------------------------------------------------ */
/* The financial opportunity (card)                                    */
/* ------------------------------------------------------------------ */

/** Figures the firm card shows, formatted from the estimate model (see FinancialCard). */
export type CardFigures = {
  perPartner: string;
  annual: string;
  fiveYear: string;
  partners: number;
  attorneys: number;
  revenue: string;
  feeDiscount: string;
  glide: string;
  hoursPerLawyer: string;
  table: { label: string; today: string; mso: string }[];
};

export const financialCard = {
  id: "financial-opportunity",
  eyebrow: "The financial opportunity",
  firm: {
    title: "Lower cost to run the firm. More profit for your partners. Technology that keeps pace.",
    figure: (f: CardFigures) => `About ${f.perPartner} more profit per partner each year, from a lower fee alone.`,
    support: (f: CardFigures) =>
      `${f.annual} a year for the whole firm once the work has moved, and ${f.fiveYear} over five years, before transition costs.`,
    caption: (f: CardFigures) =>
      `An illustrative firm with ${f.partners} partners, ${f.attorneys} other lawyers and ${f.revenue} in revenue. ${ESTIMATE_NOTE} ${TRANSITION_TERMS}`,
    tableTitle: "Today versus with the MSO (annual, base case)",
    tableHead: { today: "Today", mso: "With the MSO" },
    tableRows: {
      opex: "Operating cost, including the MSO fee",
      profit: "Partner profit",
      margin: "Profit margin",
      ppp: "Profit per partner",
    },
    valuesTitle: "Three sources of value",
    values: (f: CardFigures) => [
      {
        title: "Lower operating cost.",
        body: `The fee starts ${f.feeDiscount} below your current cost for the work that moves, and is designed to fall each year (illustrated at ${f.glide}).`,
      },
      {
        title: "More lawyer capacity.",
        body: `About ${f.hoursPerLawyer} hours per lawyer a year are released. That is capacity, not a saving: turning it into new work is an optional upside, shown separately and off by default.`,
      },
      {
        title: "Predictable cost.",
        body: "A fixed or per-unit fee agreed in advance, benchmarked to fair market value and never a share of your legal fees.",
      },
    ],
    commitment:
      "A long-term service agreement. No upfront technology implementation. A fixed or per-unit fee, never a share of your legal fees.",
    primary: { label: "See the estimate for a typical firm" },
    secondary: { label: "Get your firm’s numbers", href: CONTACT_MLO },
  },
  corporate: {
    title: "More legal work done, for the same budget.",
    valuesTitle: "Three sources of value",
    values: [
      {
        title: "Lower cost per routine matter.",
        body: "The business handles routine work through self-service under legal’s rules, and the operations team runs the rest.",
      },
      {
        title: "More work in house.",
        body: "AI and the operations team make work viable in house that went to outside counsel.",
      },
      {
        title: "Capacity without headcount.",
        body: "The operations team adds capacity while headcount stays level.",
      },
    ],
    evidence: [
      {
        text: "64% of in-house teams expect to rely less on outside counsel because of generative AI, and 50% expect lower outside counsel costs.",
        source: "ACC and Everlaw, 2025",
      },
      { text: "39% answer rising work by asking existing staff to do more.", source: "CLOC, 2025" },
    ],
    commitment: "A long-term service agreement. No upfront technology implementation. A fixed or per-unit fee.",
    primary: { label: "See the estimate for a typical department" },
    secondary: { label: "Get your department’s numbers", href: CONTACT_MLO },
  },
};

/**
 * The three value cards under the card on /services. Cards 1 and 2 keep the
 * estimate's own objective text (title and question); card 3 is firm only.
 */
export const valueCards = {
  /** 2026-12-08: in place of member equity, which is off the public site. */
  terms: {
    title: "Predictable cost",
    body: "A fixed or per-unit fee agreed in advance, benchmarked to fair market value and never a share of your legal fees.",
  },
};

/* ------------------------------------------------------------------ */
/* How we're different                                                 */
/* ------------------------------------------------------------------ */

export type Point = { title: string; body: string; href?: string; linkLabel?: string };

export const different = {
  id: "how-we-are-different",
  eyebrow: "How we’re different",
  title: "Operations, not services.",
  items: {
    firm: [
      {
        title: "Not just a financial transaction.",
        body: "Most MSO offers start with capital. Spaarke starts with the platform and the operations that run your practice, and your firm stays lawyer-owned with no investor required.",
      },
      { title: "Not an ALSP.", body: "ALSPs take on your work. We make your team able to do more of it." },
      {
        title: "Not another tool.",
        body: "Point tools fix one workflow. Spaarke is one system of record, with the people and process to run it.",
      },
      {
        title: "A platform that learns.",
        body: "Methods that work across the network improve the platform for every member. Your own practices stay yours.",
      },
    ],
    corporate: [
      {
        title: "Not legal managed services.",
        body: "Managed services perform work for you. We run the operations around your team, and legal judgment and legal work stay with you.",
      },
      {
        title: "Not a point tool.",
        body: "Point tools fix one workflow. Spaarke is one record of matters, requests, documents and spend, with an operations team to run it.",
      },
      {
        title: "Not DIY AI.",
        body: "Copilot and ChatGPT draft. They do not give you a governed record or an operations team.",
      },
      {
        title: "A platform that learns.",
        body: "Methods that work across the network improve the platform for every member. Your own practices stay yours.",
      },
    ],
  } satisfies ByAudience<Point[]>,
};

/* ------------------------------------------------------------------ */
/* Why trust an early-stage operator                                   */
/* ------------------------------------------------------------------ */

const method: Point = {
  title: "The method.",
  body: "The Spaarke Method: how work is designed, implemented and operated.",
  href: "/why-spaarke/the-spaarke-method",
  linkLabel: "Read the Spaarke Method",
};
const architecture: Point = {
  title: "The architecture.",
  body: `Built on Microsoft, and it can run in your own environment. ${AI_TRAINING_LINE}`,
};
const lines: Point = {
  title: "The lines we hold.",
  body: `${LINE_WE_HOLD} The fee is never a share of your legal fees.`,
};

export const trust = {
  id: "why-trust",
  eyebrow: "Why trust an early-stage operator",
  title: "We’re early. Here is what you can check.",
  items: {
    firm: [
      method,
      architecture,
      lines,
      {
        title: "Founding members.",
        body: "A limited number of firms shape Managed Legal Operations with us and receive founding terms.",
      },
    ],
    corporate: [
      method,
      architecture,
      lines,
      {
        title: "Design clients.",
        body: "A limited number of departments shape Managed Legal Operations with us as design clients.",
      },
    ],
  } satisfies ByAudience<Point[]>,
};

/* ------------------------------------------------------------------ */
/* Network                                                             */
/* ------------------------------------------------------------------ */

export const mloNetwork = {
  title: "One operator. A network that gets stronger with every member.",
  body: "Methods that work across the network improve the platform for every member. Your own practices stay yours.",
};

/** Added to the home page's AI platform block. */
export const aiPlatformNote = `The platform can run in your own Microsoft environment and works with the AI you choose. ${AI_TRAINING_LINE}`;

/* ------------------------------------------------------------------ */
/* What is MLO (/services)                                             */
/* ------------------------------------------------------------------ */

export const whatIsMlo = {
  id: "what-is-mlo",
  eyebrow: "What is Managed Legal Operations",
  body: {
    firm: `Managed Legal Operations (MLO) is how the service runs: the technology, people and process behind the business operations your firm agrees to move. A Management Services Organization (MSO) is the structure that delivers it: a separate entity that provides your business operations. ${LINE_WE_HOLD}`,
    corporate:
      "Managed Legal Operations (MLO) is how the service runs: the technology, people and process behind the operations your department agrees to move. The platform can run in your own Microsoft environment. Your lawyers keep every legal decision.",
  } satisfies ByAudience<string>,
};

/* ------------------------------------------------------------------ */
/* Managed Operations page (/services), 2026-12-03                     */
/* ------------------------------------------------------------------ */

/**
 * Block 2, "What Spaarke does, and the value": the What is Spaarke text
 * (src/content/home/r2.ts), the MLO definition above, then these points.
 */
export const whatSpaarkeDoes = {
  id: "what-is-mlo",
  eyebrow: "What Spaarke does",
  points: {
    firm: [
      "Your firm stays 100% lawyer-owned.",
      "Your non-legal operations move into a dedicated MSO run by Spaarke.",
      "The fee is fixed or per-unit, benchmarked to fair market value, and never tied to your legal fees. Attorneys review all AI output.",
    ],
    corporate: [
      "Your lawyers keep legal judgment, privileged work and every decision about outside counsel.",
      "Spaarke’s platform and operations team run the operations around them.",
      "The fee is fixed or per-unit. Your lawyers review all AI output.",
    ],
  } satisfies ByAudience<string[]>,
};

/** Block 3 on /services: headline and closing line for both audiences. */
export const whyMloNow = {
  id: "why-now",
  eyebrow: "Why MLO, why now",
  title: "The economics of legal are being rewritten.",
  close: "The firms and teams that win will not just buy AI tools. They will redesign how legal is operated.",
};

export type SolveStep = { title: string; body: string; link?: { label: string; href: string } };

/** Block 4 on /services: three steps above the solves table. */
export const solveSteps: ByAudience<SolveStep[]> = {
  firm: [
    { title: "The platform.", body: "One system of record and AI for the work, in the tools your lawyers already use." },
    {
      title: "The redesign.",
      body: "Legal engineers work alongside your team, using the Spaarke Method, to redo each workflow on the platform.",
      link: { label: "Read the Spaarke Method", href: "/why-spaarke/the-spaarke-method" },
    },
    { title: "The operation.", body: "Your dedicated MSO’s team runs it day to day to agreed service levels, and improves it each year." },
  ],
  corporate: [
    {
      title: "The platform.",
      body: "One system of record and AI for the work, in the tools your team already uses. It can run in your own Microsoft environment.",
    },
    {
      title: "The redesign.",
      body: "Legal engineers work alongside your team, using the Spaarke Method, to redo each workflow on the platform.",
      link: { label: "Read the Spaarke Method", href: "/why-spaarke/the-spaarke-method" },
    },
    { title: "The operation.", body: "Spaarke’s operations team runs it day to day to agreed service levels, and improves it each year." },
  ],
};

export type Comparison = { head: [string, string]; rows: [string, string, string][]; line: string };

/** Block 7 on /services: Spaarke MLO against an ALSP or legal managed services. */
export const comparison: ByAudience<Comparison> = {
  firm: {
    head: ["Spaarke MLO", "ALSP or legal managed services"],
    rows: [
      ["What it is", "The technology, people and process that run your operations", "People and technology performing legal tasks"],
      ["Who does the legal work", "Your lawyers, always", "Typically the provider takes on the work"],
      ["What it does for your firm", "Makes your team able to do more of its own work", "Takes work from your team"],
      ["Technology", "One platform and system of record, leading the service", "The provider’s tools"],
      ["Pricing", "Fixed or per-unit", "Typically by task, hour or team"],
    ],
    line: "ALSPs take on your work. We make your team able to do more of it.",
  },
  corporate: {
    head: ["Spaarke MLO", "Legal managed services or ALSP"],
    rows: [
      ["What it is", "The technology, people and process behind your legal function", "People and technology performing legal tasks"],
      ["Who does the legal work", "Your lawyers, always", "Typically the provider takes on the work"],
      ["What it does for your team", "Makes your team able to do more of its own work", "Takes work from your team"],
      ["Record of the work", "One governed record the business can see", "The provider’s systems"],
      ["Pricing", "Fixed or per-unit", "Typically by task, hour or team"],
    ],
    line: "Managed services perform work for you. We run the operations around your team, and legal judgment and legal work stay with you.",
  },
};
