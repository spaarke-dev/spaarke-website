/**
 * Home page, release 2 (R2, started 2026-11-30).
 *
 * Owner inputs, 2026-11-30:
 * - Law firm and corporate versions: shared capabilities, different terms
 *   and focal points. The site-wide Law Firm | Corporate switch picks one.
 * - Spaarke is a technology-first managed legal operations solution.
 *   Managed legal operations is "everything other than the lawyering"; the
 *   Management Services Organization (MSO) is the legal structure.
 * - Hero (revised 2026-11-30): "Legal Operations Intelligence." first, the
 *   hook second, then the calls to action, at the bottom over a rotation of
 *   people clips and product screen walkthroughs (not composited into a
 *   scene). The tagline "A unified platform ..." left the hero; it is kept
 *   below to reuse elsewhere. "AI-native" is approved (brand-positioning.md,
 *   section 5).
 * - Primary call to action: "Start a conversation" everywhere, the hero
 *   included (2026-12-07: the hero's links match the Managed Operations
 *   hero; it read "Get started" before).
 * - Works in the organization's AI platform of choice; Spaarke provides the
 *   system of record.
 *
 * Evidence: C:\code_files\spaarke-research\2026-11-home-r2\r2-research.md
 * (private archive). Figures marked `verify` came from secondary or vendor
 * sources and are still to be checked at the primary source; the owner chose
 * on 2026-11-30 to publish them meanwhile (the flag is not shown on the page).
 */

import type { ByAudience } from "@/components/services/audience-types";
import { hero as servicesHero } from "@/app/services/content";

export type Source = { label: string; verify?: boolean };

/**
 * Home hero rotation (owner, 2026-12-01): a product walkthrough, then a
 * person, then a walkthrough, then the next person, looping. The people are
 * the five licensed Services hero clips, 8 seconds each, then two women in
 * conversation (Stocksy 5786700, order 1036677, added 2026-12-02).
 *
 * The walkthroughs are the app itself on a screen in licensed Stocksy clips
 * (order 1036677): screen recordings with fictional demo data, composited
 * onto the clip's laptop or monitor and tracked with the camera. Dark and
 * light alternate:
 *   1. Daily Briefing, dark, on an over-the-shoulder monitor (5864216)
 *   2. Contract review in Word, light, on a close-up laptop (7433210)
 *   3. Contract review in Word, dark, on a laptop on a stand (3656638)
 *   4. Daily Briefing, light, on the over-the-shoulder monitor (5864216)
 *   5. Cowork decisions, dark, on a laptop across the table (4350222)
 * Served from Azure blob storage like the Services clips: system-N.mp4
 * (1280x720), system-N-sm.mp4 (640x360, phones) and system-N.jpg (first
 * frame). The folder is versioned with a one-year immutable cache, so a
 * changed clip goes in a new folder. `focus` keeps the screen in view when
 * a narrow viewport crops the sides. v3 (2026-12-02) added clip 5. v4
 * (2026-12-02) recuts clip 5 to 5.7 s without the hands over the screen or
 * the fast pan, with a steadier track and clean screen edges, and adds
 * person-6 (5786700); clips 1-4 are the v2 files, copied unchanged. To
 * change a clip, upload to a new folder (v5).
 */
const HOME_HERO = "https://stspaarkewebsite.blob.core.windows.net/videos/home/hero/v4";

const system = (n: number, focus: string) => ({
  src: `${HOME_HERO}/system-${n}.mp4`,
  small: `${HOME_HERO}/system-${n}-sm.mp4`,
  poster: `${HOME_HERO}/system-${n}.jpg`,
  focus,
});

const systemClips = [
  system(1, "30% 50%"),
  system(2, "35% 50%"),
  system(3, "15% 50%"),
  system(4, "30% 50%"),
  system(5, "55% 50%"),
];

const people = [
  ...servicesHero.media.videos,
  {
    src: `${HOME_HERO}/person-6.mp4`,
    small: `${HOME_HERO}/person-6-sm.mp4`,
    poster: `${HOME_HERO}/person-6.jpg`,
    focus: "62% 50%",
  },
];

export const homeHeroMedia = {
  fallbackImage: servicesHero.media.fallbackImage,
  fallbackFocus: servicesHero.media.fallbackFocus,
  clips: people.flatMap((person, i) => [
    systemClips[i % systemClips.length],
    { ...person, max: 8 },
  ]),
};

export const homeHero = {
  hook: {
    firm: "Get back to being a lawyer.",
    corporate: "Manage legal like a business.",
  } satisfies ByAudience<string>,
  category: "Legal Operations Intelligence.",
  /** The lead and detail are not shown on the home page since 2026-11-30;
   *  kept to reuse elsewhere. */
  lead: "A unified platform that delivers managed legal operations and AI-native technology.",
  /** Three ways in, each to a section of the page; no set journey (brief, page 3). */
  choices: {
    firm: [
      { label: "Explore your economics", href: "#financial-opportunity" },
      { label: "See how MLO works", href: "#model" },
      { label: "What changes for my firm?", href: "#how-it-works" },
    ],
    corporate: [
      { label: "Explore capacity and budget", href: "#financial-opportunity" },
      { label: "See how MLO works", href: "#model" },
      { label: "What changes for my team?", href: "#how-it-works" },
    ],
  } satisfies ByAudience<{ label: string; href: string }[]>,
  detail: {
    firm: "Spaarke manages the business operations your firm agrees to move, from intake and matters to billing, documents and AI, so your lawyers spend their time on clients and the law.",
    corporate:
      "Spaarke runs the operations behind your legal team, from intake and matters to spend, contracts and reporting, with the measures the business expects from every other function.",
  } satisfies ByAudience<string>,
  primaryCta: { label: "Start a conversation", href: "/meet" },
  secondaryCta: { label: "See how it works", href: "#model" },
};

/**
 * What is Spaarke (copy v2.2, Part 1, 2026-12-03): the first block under the
 * hero. Shared Managed Legal Operations blocks are in src/content/mlo.
 */
export const whatIsSpaarke = {
  id: "what-is-spaarke",
  eyebrow: "What is Spaarke",
  title: {
    firm: "Spaarke manages the business operations your firm agrees to move.",
    corporate: "Spaarke runs the operations around your legal team.",
  } satisfies ByAudience<string>,
  body: {
    firm: "Spaarke is the technology-led managed legal operations partner for law firms. Managed Legal Operations is the technology, people and process that run the business of your practice, delivered through a dedicated MSO under a long-term service agreement. Your firm stays lawyer-owned and your lawyers keep every legal judgment. The platform does the heavy lifting, and your team moves with you.",
    corporate:
      "Spaarke is the technology-led managed legal operations partner for corporate legal departments. Managed Legal Operations is the technology, people and process behind your legal function, so your lawyers keep the judgment while the business gets faster, closer legal help. The platform can run in your own Microsoft environment, with the AI you choose.",
  } satisfies ByAudience<string>,
  values: {
    firm: [
      "Lower cost per unit of work, at a fixed or per-unit price.",
      "Larger-firm technology and AI, with no upfront technology implementation, under a long-term service agreement.",
      "A firm that stays lawyer-owned, with partners back on the practice.",
    ],
    corporate: [
      "Routine legal work the business can handle itself, within rules legal sets.",
      "More work done in house, at a lower cost per matter and with no upfront technology implementation, under a long-term service agreement.",
      "One record of legal work that the business can see.",
    ],
  } satisfies ByAudience<string[]>,
};

/**
 * Threat and response (owner, 2026-12-08). Law firm view of the "What is
 * Spaarke" section: three threats on the left, Spaarke's response to each on
 * the right. Figures checked 2026-12-08: KPMG General Counsel Outlook (nearly
 * 500 GCs, reported by Non-Billable); ACC and Everlaw, 2025 (also in
 * src/content/mlo whyCare); Crosby $60M Series B (March 2026) plus Manifest
 * OS $60M Series A (April 2026).
 */
/** Card titles are two lines (owner, 2026-12-09): the kicker, then the title. */
/** The chart in a threat card (owner, 2026-12-09), drawn from the cited research. */
export type ThreatChart =
  | { kind: "share"; value: number; label: string }
  | { kind: "bars"; title: string; bars: { label: string; value: number }[] }
  | { kind: "compare"; title: string; now: string; before: string; rows: { label: string; now: number; before: number }[] }
  | { kind: "rounds"; title: string; rounds: { name: string; amount: number; round: string; date: string }[] };
export type Threat = {
  label: string;
  kicker: string;
  title: string;
  body: string;
  stat: string;
  detail: string;
  chart: ThreatChart;
  /** Two supporting figures from the same research, under the chart. */
  figures: { value: string; text: string }[];
  /** What the research is, under the figures. */
  note: string;
  sources: { label: string; url?: string }[];
};
/** Each response carries a small visual (owner, 2026-12-08): the estimate's margin, the hours given back, the structure. */
export type ResponseVisual = "margin" | "hours" | "structure" | "deptCost" | "deptHours" | "deptStructure";
export type Response = {
  label: string;
  kicker: string;
  title: string;
  body: string;
  visual: ResponseVisual;
  link: { label: string; href: string };
};

/** The section's content for one audience. */
export type ThreatResponseContent = {
  eyebrow: string;
  /** Line 1, then line 2 in gray and its last sentence in blue (owner, 2026-12-09). */
  title: readonly [string, string, string];
  intro: string;
  threats: Threat[];
  responses: Response[];
};

export const threatResponse = {
  /** The last sentence is set in the brand blue, on the second line (owner, 2026-12-09). */
  title: ["Attorneys see AI as an existential threat.", "They are right.", "And Spaarke has a response."] as const,
  eyebrow: "Challenges facing the practice of law",
  intro: "Three converging forces are redefining the traditional economics of legal services.",
  threats: [
    {
      label: "Threat 1",
      kicker: "Margin Compression",
      title: "Clients challenge the billable hour",
      body: "Clients want to pay for value, not time.",
      stat: "87%",
      detail: "of general counsel prefer value-based pricing over hourly billing",
      chart: { kind: "share", value: 87, label: "87 of every 100 general counsel" },
      figures: [
        { value: "82%", text: "expect firms to clearly explain how they use AI" },
        { value: "2 in 3", text: "want more tech-enabled services from their external providers" },
      ],
      note: "KPMG General Counsel Outlook: nearly 500 general counsel and senior legal leaders in 28 jurisdictions, reported May 2026.",
      sources: [
        { label: "KPMG General Counsel Outlook", url: "https://www.nonbillable.co.uk/news/law-firms-asked-to-show-ai-use-kpmg-survey" },
      ],
    },
    {
      label: "Threat 2",
      kicker: "Revenue Displacement",
      title: "Clients bring legal work in-house",
      body: "In-house teams are using AI to do more of the work themselves.",
      stat: "64%",
      detail: "of in-house teams expect to rely less on outside counsel, up from 58% in 2024",
      chart: {
        kind: "bars",
        title: "Work in-house teams see an opportunity to insource",
        bars: [
          { label: "Drafting", value: 78 },
          { label: "Contract management", value: 71 },
          { label: "Research", value: 62 },
        ],
      },
      figures: [
        { value: "50%", text: "expect reduced outside counsel costs" },
        { value: "61%", text: "plan to push for change in how legal services are delivered and priced" },
      ],
      note: "ACC and Everlaw generative AI survey: 657 in-house legal professionals in 30 countries, October 2025.",
      sources: [{ label: "ACC and Everlaw, October 2025", url: "https://www.everlaw.com/press/release/acc-report-2025/" }],
    },
    {
      label: "Threat 3",
      kicker: "Competitive Disruption",
      title: "AI-native firms reset the economics",
      body: "New firms built on AI price by the deliverable, not the hour.",
      stat: "$120M",
      detail: "raised in two 2026 rounds by Crosby and Manifest, which deliver AI-enabled legal services",
      chart: {
        kind: "rounds",
        title: "Two rounds, two months apart",
        rounds: [
          { name: "Crosby", amount: 60, round: "Series B", date: "March 2026" },
          { name: "Manifest", amount: 60, round: "Series A", date: "April 2026" },
        ],
      },
      figures: [
        { value: "$900", text: "per document for Covenant’s limited partnership agreement review, approximately 90% less than traditional pricing" },
        { value: "58 min", text: "median turnaround for Crosby’s AI-powered contract review" },
      ],
      note: "AI-native firms offer fixed fees, per-transaction pricing or subscriptions (International Bar Association, December 2025).",
      sources: [
        { label: "Crosby, March 2026", url: "https://www.law360.com/pulse/articles/2460033" },
        { label: "Manifest, April 2026", url: "https://www.businesswire.com/news/home/20260427884891/en/" },
        { label: "IBA, December 2025", url: "https://www.ibanet.org/AI-native-law-firm-regulatory-innovation-and-fundamental-restructuring-of-legal-service-delivery" },
      ],
    },
  ] satisfies Threat[],
  responses: [
    {
      label: "Response 1",
      kicker: "Improved Efficiency",
      title: "Fundamentally change your cost of delivery",
      body: "Lower unit costs. Greater pricing flexibility. Stronger profitability.",
      visual: "margin",
      link: { label: "Explore your firm’s economics", href: "#financial-opportunity" },
    },
    {
      label: "Response 2",
      kicker: "New Revenue Opportunities",
      title: "Deliver more value with less effort",
      body: "Faster delivery. More competitive pricing. Greater capacity for high-value legal work.",
      visual: "hours",
      link: { label: "Discover Services as Software", href: "#how-spaarke-solves-it" },
    },
    {
      label: "Response 3",
      kicker: "New Law Firm Business Model",
      title: "Technology-led “Services as Software”",
      body: "The advantages of scale. Without surrendering your independence.",
      visual: "structure",
      link: { label: "Explore Managed Legal Operations", href: "/services" },
    },
  ] satisfies Response[],
} satisfies ThreatResponseContent;

/**
 * The corporate view of the section (owner, 2026-12-09): the same structure,
 * with the threats facing legal departments and the department estimate.
 * Figures checked in the research library (content-platform/research).
 */
export const threatResponseCorporate = {
  eyebrow: "Challenges facing the legal function",
  title: ["Legal teams see AI as an existential threat.", "They are right.", "And Spaarke has a response."] as const,
  intro: "Three converging forces are redefining what the business expects from its legal function.",
  threats: [
    {
      label: "Threat 1",
      kicker: "Budget Pressure",
      title: "Demand outpaces budget and headcount",
      body: "Demand keeps rising while budgets and teams hold flat.",
      stat: "37%",
      detail: "of legal departments expect outside counsel spend to rise, down from 58% a year earlier",
      chart: {
        kind: "compare",
        title: "Departments expecting spend to rise",
        now: "2026 report",
        before: "A year earlier",
        rows: [
          { label: "Outside counsel spend", now: 37, before: 58 },
          { label: "Inside spend", now: 47, before: 65 },
        ],
      },
      figures: [
        { value: "63%", text: "name regulatory compliance as a driver of rising workload" },
        { value: "58%", text: "name cybersecurity" },
      ],
      note: "CLOC 2026 State of the Industry Report, from the 2025 Harbor Law Department Survey of 135 legal departments.",
      sources: [
        {
          label: "CLOC, March 2026",
          url: "https://cloc.org/newsdesk/cloc-releases-2026-state-of-the-industry-report-rising-legal-demand-outpaces-budget-and-staffing-growth-forcing-operational-shift/",
        },
      ],
    },
    {
      label: "Threat 2",
      kicker: "Rising Expectations",
      title: "The business expects AI-speed answers",
      body: "Chief executives want legal to work at the speed of AI.",
      stat: "47%",
      detail: "of chief legal officers say their CEO wants them to develop technology and AI proficiency",
      chart: {
        kind: "bars",
        title: "Active generative AI use in US in-house teams",
        bars: [
          { label: "2024", value: 23 },
          { label: "2025", value: 52 },
        ],
      },
      figures: [
        { value: "71%", text: "of general counsel plan to invest more in tech than talent" },
        { value: "35%", text: "call expanding team capacity without adding headcount a key priority" },
      ],
      note: "ACC 2026 Chief Legal Officers Survey (1,049 CLOs in 43 countries); ACC and Everlaw, October 2025; KPMG General Counsel Outlook, May 2026.",
      sources: [
        { label: "ACC, January 2026", url: "https://www.acc.com/sites/default/files/2026-01/2026-ACC-Chief-Legal-Officers-Survey-Key-Findings.pdf" },
        { label: "ACC and Everlaw, October 2025", url: "https://www.everlaw.com/press/release/acc-report-2025/" },
        { label: "KPMG General Counsel Outlook", url: "https://www.nonbillable.co.uk/news/law-firms-asked-to-show-ai-use-kpmg-survey" },
      ],
    },
    {
      label: "Threat 3",
      kicker: "Value Gap",
      title: "Legal struggles to show its value",
      body: "The rest of the business does not see what legal contributes.",
      stat: "17%",
      detail: "of other C-suite executives see legal as a significant contributor to business objectives, against 86% of general counsel",
      chart: {
        kind: "bars",
        title: "See legal as a significant contributor",
        bars: [
          { label: "General counsel", value: 86 },
          { label: "Other C-suite executives", value: 17 },
        ],
      },
      figures: [
        { value: "83%", text: "of legal teams track outside counsel spend" },
        { value: "28%", text: "track time to resolution" },
      ],
      note: "Thomson Reuters, State of the Corporate Law Department 2026 (more than 2,300 general counsel interviews); ACC and Everlaw, 2026.",
      sources: [
        { label: "Thomson Reuters, March 2026", url: "https://www.thomsonreuters.com/en/institute/reports/state-of-the-corporate-law-department-report-2026" },
        { label: "ACC and Everlaw, 2026", url: "https://corporatecounselnow.com/your-legal-teams-data-infrastructure-ai-ready" },
      ],
    },
  ] satisfies Threat[],
  responses: [
    {
      label: "Response 1",
      kicker: "Improved Efficiency",
      title: "Lower the unit cost of legal work",
      body: "Lower unit costs. Predictable fees. Savings that grow each year. Operations and support work move to Spaarke for a fixed or per-unit fee below what they cost today.",
      visual: "deptCost",
      link: { label: "Explore your department’s economics", href: "#financial-opportunity" },
    },
    {
      label: "Response 2",
      kicker: "More Capacity",
      title: "Faster answers for the business",
      body: "Faster responses. More time for strategic work. Less routine work sent outside.",
      visual: "deptHours",
      link: { label: "Discover Services as Software", href: "#how-spaarke-solves-it" },
    },
    {
      label: "Response 3",
      kicker: "New Operating Model",
      title: "Legal operations, run as a service",
      body: "Enterprise capabilities. Under your control.",
      visual: "deptStructure",
      link: { label: "Explore Managed Legal Operations", href: "/services" },
    },
  ] satisfies Response[],
} satisfies ThreatResponseContent;

/**
 * The model block (2026-12-03): copy from src/content/mlo (mloModel). Kept
 * here: the pillars, shown under "How Spaarke solves it" and renamed
 * Technology, People and process, Structure, and the two ways to work with
 * Spaarke. Pillar 03 is the MSO structure, so it shows in the law firm view
 * only.
 */
export const model = {
  id: "model",
  pillars: [
    {
      n: "01",
      kicker: "Technology",
      title: "Legal Operations Intelligence",
      body: "One system of record for matters, documents, spend and decisions, built on an ontology of legal work, so people and AI work from the full context.",
      firmOnly: false,
    },
    {
      n: "02",
      kicker: "People and process",
      title: "Legal engineers and operators",
      body: "Legal engineers translate your processes into the platform, and an operations team runs and improves them, one decision at a time.",
      firmOnly: false,
    },
    {
      n: "03",
      kicker: "Structure",
      title: "A dedicated Management Services Organization",
      body: "An MSO run by Spaarke under a services agreement. The MSO is the legal structure; managed legal operations is the service it provides.",
      firmOnly: true,
    },
  ],
  waysTitle: "Two ways to work with Spaarke",
  ways: [
    {
      title: "Let Spaarke run it",
      /** Corporate: no dedicated-entity statement (2026-12-03). */
      body: {
        firm: "Managed legal operations through a dedicated MSO, at a fixed or per-unit price, under a long-term service agreement.",
        corporate: "Managed legal operations at a fixed or per-unit price, under a long-term service agreement.",
      },
      link: { label: "See Managed Legal Operations", href: "/services" },
      primary: true,
    },
    {
      title: "Run it yourself",
      body: {
        firm: "License the Legal Operations Intelligence platform, hosted by Spaarke or run in your own Microsoft environment, with legal engineers to set it up.",
        corporate:
          "License the Legal Operations Intelligence platform, hosted by Spaarke or run in your own Microsoft environment, with legal engineers to set it up.",
      },
      link: { label: "See the platform", href: "/platform" },
      primary: false,
    },
  ],
  reading: { label: "The Spaarke Method", href: "/why-spaarke/the-spaarke-method" },
};

export const aiPlatform = {
  eyebrow: "Your AI platform",
  title: "Works in the AI platform your organization chooses.",
  intro:
    "Organizations are standardizing on one enterprise AI platform, and legal teams are building around the one their company chose. Spaarke works there, in Microsoft 365 Copilot, ChatGPT, Claude and others, and supplies what none of them has on its own: the legal team's system of record.",
  /** Owner confirmed this list on 2026-11-30. */
  surfaces: ["Microsoft 365 Copilot", "ChatGPT", "Claude"],
  ownAgents: "Your own agents",
  surfacesLabel: "Where your people ask and act",
  governed: {
    label: "Spaarke · governed actions and Legal IQ",
    body: "AI proposes, people confirm, and every action is recorded with its evidence and who approved it.",
  },
  record: {
    label: "Spaarke · the legal system of record",
    body: "One model of matters, documents, requests, obligations, spend and decisions.",
    systems: ["Document management", "E-billing", "Contracts", "Email and Teams", "Finance"],
    note: "Integrates and extends the systems you keep",
  },
  points: [
    {
      title: "Your model can change. Your record stays.",
      body: "A change of AI model or provider leaves the ontology, the governed actions and the decision record in place.",
    },
    {
      title: "Your governance applies.",
      body: "Spaarke runs with the identity, security and audit your organization has already approved, at enterprise scale.",
    },
  ],
  proof: {
    firm: {
      value: "76%",
      label: "of law firms use or are exploring Microsoft 365 Copilot, and 44% Claude.",
      source: { label: "ILTA Technology Survey 2026, via LawSites", verify: true },
    },
    corporate: {
      value: "Almost half",
      label: "of corporate legal departments already have an enterprise-wide generative AI tool.",
      source: { label: "Thomson Reuters Institute, State of the Corporate Law Department, 2026" },
    },
  } satisfies ByAudience<{ value: string; label: string; source: Source }>,
  reading: [
    { label: "Microsoft Is Now the Platform for Legal AI", href: "/why-spaarke/microsoft-is-now-the-platform-for-legal-ai" },
    { label: "What Attorneys Need to Know About AI Architecture", href: "/why-spaarke/what-attorneys-need-to-know-about-ai" },
  ],
};

export type HomeArticle = { tag: string; title: string; blurb: string; href: string };

export const writing = {
  id: "writing",
  eyebrow: "From our writing",
  title: "The thinking behind the platform.",
  all: { label: "All articles", href: "/why-spaarke" },
  articles: {
    firm: [
      {
        tag: "Method",
        title: "The Spaarke Method",
        blurb: "How legal engineers build the platform with a firm or department, one decision at a time.",
        href: "/why-spaarke/the-spaarke-method",
      },
      {
        tag: "AI architecture",
        title: "What Attorneys Need to Know About AI Architecture",
        blurb: "Four architecture choices that decide privilege, quality, cost and shared intelligence.",
        href: "/why-spaarke/what-attorneys-need-to-know-about-ai",
      },
      {
        tag: "AI platforms",
        title: "Microsoft Is Now the Platform for Legal AI",
        blurb: "Why the organization chooses the model, and what the legal team builds on it.",
        href: "/why-spaarke/microsoft-is-now-the-platform-for-legal-ai",
      },
    ],
    corporate: [
      {
        tag: "The shift",
        title: "The New Mandate for Legal Operations",
        blurb: "How departments are redesigning the way legal work is delivered, and the role of legal operations.",
        href: "/why-spaarke/managing-legal-operations",
      },
      {
        tag: "Foundation",
        title: "The Legal Operations Intelligence Ontology",
        blurb: "A governed model of the department's data, logic and actions, and why it is the department's intellectual capital.",
        href: "/why-spaarke/legal-operations-ontology",
      },
      {
        tag: "Operations",
        title: "Legal Ops Is Not IT for Lawyers",
        blurb: "Legal operations as the COO function of legal, not administrative support.",
        href: "/why-spaarke/legal-ops-is-not-it-for-lawyers",
      },
    ],
  } satisfies ByAudience<HomeArticle[]>,
};

/** Headline and body come from src/content/mlo (mloNetwork). */
export const network = {
  eyebrow: "The member network",
  link: { label: "See how the network works", href: "/services#network" },
};

export const homeClosing = {
  line: {
    firm: "Practice law. We'll run the operations.",
    corporate: "Lead the legal work. We'll run the operations.",
  } satisfies ByAudience<string>,
  /** One button (2026-12-03). */
  primaryCta: { label: "Start a conversation", href: "/meet" },
};
