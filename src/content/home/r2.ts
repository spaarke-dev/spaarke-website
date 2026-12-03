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
 * - Primary call to action: "Get started" in the hero (unchanged); every
 *   other primary button reads "Start a conversation" (2026-12-03).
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
  detail: {
    firm: "Spaarke runs everything other than the lawyering, from intake and matters to billing, documents and AI, so your lawyers spend their time on clients and the law.",
    corporate:
      "Spaarke runs the operations behind your legal team, from intake and matters to spend, contracts and reporting, with the measures the business expects from every other function.",
  } satisfies ByAudience<string>,
  primaryCta: { label: "Get started", href: "/meet" },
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
    firm: "Spaarke runs everything in your firm except the lawyering.",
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
      "A lawyer-owned firm, with equity in Spaarke based on your contribution.",
    ],
    corporate: [
      "Routine legal work the business can handle itself, within rules legal sets.",
      "More work done in house, at a lower cost per matter and with no upfront technology implementation, under a long-term service agreement.",
      "One record of legal work that the business can see.",
    ],
  } satisfies ByAudience<string[]>,
};

export type ShiftRow = {
  label: string;
  before: { title: string; figure: string; source: Source };
  after: { title: string; figure: string; source?: Source };
};

export const shift = {
  eyebrow: "The shift",
  title: "Legal services are now bought and delivered differently.",
  intro: {
    firm: "Clients are moving work toward fixed prices, their own teams and providers that use AI well. A firm that still sells hours and runs its own back office carries the cost of both, while its clients expect the savings.",
    corporate:
      "Departments are buying outcomes instead of hours and moving routine work in-house or to managed providers. Legal leaders now have to decide how the department will run once AI is part of every workflow, and who will run it.",
  } satisfies ByAudience<string>,
  beforeLabel: "How it has worked",
  afterLabel: "Where it is heading",
  rows: [
    {
      label: "What clients buy",
      before: {
        title: "Hours",
        figure: "90% of legal dollars still flow through hourly rates.",
        source: { label: "Thomson Reuters Institute and Georgetown Law, 2026" },
      },
      after: {
        title: "Outcomes and fixed scope",
        figure: "Departments expect hourly work to fall from 72% to 44% within two to three years.",
        source: { label: "Deloitte Legal, The AI Imperative, 2026" },
      },
    },
    {
      label: "Who does the work",
      before: {
        title: "Lawyers, in-house or at a firm",
        figure: "In-house teams 60%, outside counsel 35%, other providers 5%.",
        source: { label: "CLOC State of the Industry, 2025" },
      },
      after: {
        title: "Lawyers, with managed services and AI",
        figure: "60% of general counsel are increasing their use of Big Four firms or alternative providers.",
        source: { label: "EY Law General Counsel Study, 2025" },
      },
    },
    {
      label: "Where the work lives",
      before: {
        title: "Separate systems for each job",
        figure: "87% of legal departments report data problems: scattered data and disconnected platforms.",
        source: { label: "EY Law General Counsel Study, 2025" },
      },
      after: {
        title: "One operating record",
        figure: "People and AI work from the same model of matters, documents, spend and decisions.",
      },
    },
    {
      label: "How capacity grows",
      before: {
        title: "More hours from the same people",
        figure: "Asking existing staff to take on more is the most common response to rising work (39%).",
        source: { label: "CLOC State of the Industry, 2025" },
      },
      after: {
        title: "Technology and operations first",
        figure: "63% of chief legal officers expect headcount to stay level as roles change around AI.",
        source: { label: "ACC Chief Legal Officers Survey, 2026" },
      },
    },
  ] satisfies ShiftRow[],
  gap: {
    expect: { value: "70%", label: "of corporate legal teams expect AI productivity gains from their outside firms" },
    deliver: { value: "6%", label: "say most of their firms deliver them" },
    comment: {
      firm: "That gap is your clients' next conversation about price. Firms that can show the gains will keep the work.",
      corporate:
        "The gains have to come from how the department runs its own work, not only from what its firms promise.",
    } satisfies ByAudience<string>,
    source: { label: "Thomson Reuters Institute, Future of Professionals 2026" } satisfies Source,
  },
  reading: [
    { label: "The New Mandate for Legal Operations", href: "/why-spaarke/managing-legal-operations" },
    {
      label: "How to Build the Legal Operations Intelligence Platform",
      href: "/why-spaarke/building-the-legal-operations-intelligence-platform",
    },
  ],
};

export type StackTile = { name: string; share?: string; holds: string };

export const legacySystems = {
  eyebrow: "Why legal systems fall short",
  title: "Existing systems aren't meeting the challenge.",
  intro: {
    firm: "Most firms run practice management, a document system, accounting and billing, and a growing set of AI tools, bought at different times for different jobs. The matter is spread across all of them, and people reconcile it by hand.",
    corporate:
      "Most departments run e-billing, document management and matter management as separate products, often from different vendors, with contracts, spreadsheets and email around them. Each holds one view of the work. None holds the whole matter.",
  } satisfies ByAudience<string>,
  stackTitle: {
    firm: "What a typical firm runs to manage one matter",
    corporate: "What a typical legal department runs",
  } satisfies ByAudience<string>,
  stackSource: {
    firm: { label: "Illustrative" },
    corporate: { label: "Adoption: CLOC State of the Industry, 2025" },
  } satisfies ByAudience<Source>,
  stack: {
    firm: [
      { name: "Practice management", holds: "Clients, matters, conflicts and time." },
      { name: "Document management", holds: "Pleadings, contracts and correspondence." },
      { name: "Accounting and billing", holds: "Invoices, trust accounts and collections." },
      { name: "Intake and CRM", holds: "Prospects, referrals and new business." },
      { name: "Email and spreadsheets", holds: "Everything the other systems do not." },
      { name: "AI tools", holds: "Drafting and research, beside the record." },
    ],
    corporate: [
      { name: "E-billing", share: "84%", holds: "Invoices, rates and outside counsel spend." },
      { name: "Document management", share: "72%", holds: "Contracts, filings and correspondence." },
      { name: "Matter management", share: "71%", holds: "Matters, budgets and assignments." },
      { name: "Contract management", holds: "Agreements, obligations and renewals." },
      { name: "Spreadsheets and email", holds: "Requests, trackers and reporting." },
      { name: "AI assistants", holds: "Drafting and review, beside the record." },
    ],
  } as ByAudience<StackTile[]>,
  glue: {
    firm: "Staff re-enter the same client and matter data in system after system. It is the most cited source of non-billable time at midsize firms (Actionstep, 2025).",
    corporate: "Legal operations reconciles matters, invoices and documents by hand, and reporting is rebuilt for every request.",
  } satisfies ByAudience<string>,
  cards: [
    {
      title: "Each system sees one part of the work.",
      body: "Built for its own job, no single system holds the full matter, its spend, its documents and the decisions made on it.",
      link: { label: "The Legal Operations Intelligence Ontology", href: "/why-spaarke/legal-operations-ontology" },
    },
    {
      title: "AI works beside the record.",
      body: "Assistants and drafting tools answer from what they can reach. On fragmented data they give fragmented answers, only faster.",
      link: { label: "The AI Readiness Gap", href: "/why-spaarke/the-ai-readiness-gap" },
    },
  ],
  proof: {
    firm: {
      value: "6.6",
      label: "tools used, on average, to manage a single client matter at midsize firms.",
      source: { label: "Actionstep, 2025 (vendor survey)", verify: true },
    },
    corporate: {
      value: "30%",
      label: "of legal technology projects met or exceeded their goals.",
      source: { label: "Gartner, 2025 (via Lawyers Weekly)", verify: true },
    },
  } satisfies ByAudience<{ value: string; label: string; source: Source }>,
};

export const model = {
  id: "model",
  eyebrow: "Managed Legal Operations",
  title: {
    firm: "Your firm practices law. Spaarke runs everything else.",
    corporate: "Your team does the legal work. Spaarke runs the operations behind it.",
  } satisfies ByAudience<string>,
  intro:
    "Spaarke is the managed legal operations partner for law firms and legal departments: a technology-first service that runs everything other than the lawyering, on Spaarke's own Legal Operations Intelligence platform.",
  diagramTitle: "Where the line sits",
  diagramNote: "Managed legal operations is everything other than the lawyering",
  keeps: {
    title: "The practice of law",
    label: "Stays with you",
    items: {
      firm: [
        "Legal judgment and advice",
        "Clients, conflicts and privilege",
        "Fees, billing rates and trust accounts",
        "Supervision of all legal work and AI output",
      ],
      corporate: [
        "Legal strategy and advice",
        "Outside counsel choices and spend decisions",
        "Priorities, budget and sign-off",
        "Supervision of all legal work and AI output",
      ],
    } satisfies ByAudience<string[]>,
  },
  runs: {
    title: "Everything other than the lawyering",
    label: "Run by Spaarke",
    items: {
      firm: [
        "Technology and AI",
        "Intake, matters and documents",
        "Finance, billing and collections",
        "IT, security, HR and vendors",
      ],
      corporate: [
        "Intake, matter and spend management",
        "Contract operations",
        "Technology and AI platform",
        "Reporting and benchmarking",
      ],
    } satisfies ByAudience<string[]>,
  },
  connector: "Services agreement",
  pillars: [
    {
      n: "01",
      kicker: "Platform",
      title: "Legal Operations Intelligence",
      body: "One system of record for matters, documents, spend and decisions, built on an ontology of legal work, so people and AI work from the full context.",
    },
    {
      n: "02",
      kicker: "People",
      title: "Legal engineers and operators",
      body: "Legal engineers translate your processes into the platform, and an operations team runs and improves them, one decision at a time.",
    },
    {
      n: "03",
      kicker: "Structure",
      title: "A dedicated Management Services Organization",
      body: "An MSO run by Spaarke under a services agreement. The MSO is the legal structure; managed legal operations is the service it provides.",
    },
  ],
  boundary:
    "The MSO does not practice law, share in legal fees or direct legal judgment. Its fee is fixed or per unit and never tied to legal fees. Attorneys review all AI output.",
  waysTitle: "Two ways to work with Spaarke",
  ways: [
    {
      title: "Let Spaarke run it",
      body: "Managed legal operations through a dedicated MSO, at a fixed or per-unit price, with no upfront investment.",
      link: { label: "See Managed Legal Operations", href: "/services" },
      primary: true,
    },
    {
      title: "Run it yourself",
      body: "License the Legal Operations Intelligence platform, hosted by Spaarke or run in your own Microsoft environment, with legal engineers to set it up.",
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

export type HomeStat = { value: string; label: string; source: Source };

export const capacity = {
  eyebrow: "The capacity gap",
  title: {
    firm: "Clients want more for less, and the hour is under pressure.",
    corporate: "Demand is rising. Budgets and headcount are not.",
  } satisfies ByAudience<string>,
  stats: {
    firm: [
      {
        value: "52%",
        label: "of corporate legal teams expect a larger share of work to move in-house over five years",
        source: { label: "Thomson Reuters Institute and Georgetown Law, 2026" },
      },
      {
        value: "51%",
        label: "of lawyers expect AI to move research, drafting and document work to alternative providers",
        source: { label: "Wolters Kluwer Future Ready Lawyer, 2026" },
      },
      {
        value: "9.7%",
        label: "rise in law firm technology spending in 2025",
        source: { label: "Thomson Reuters Institute and Georgetown Law, 2026" },
      },
      {
        value: "40%",
        label: "of firm professionals have been told by clients both to use AI and not to",
        source: { label: "Thomson Reuters Institute, AI in Professional Services, 2026" },
      },
    ],
    corporate: [
      {
        value: "63%",
        label: "of legal departments report rising regulatory workload",
        source: { label: "CLOC State of the Industry, 2026" },
      },
      {
        value: "37%",
        label: "expect outside counsel spend to rise, down from 58% a year earlier",
        source: { label: "CLOC State of the Industry, 2026" },
      },
      {
        value: "56%",
        label: "anticipate a headcount freeze or reduction in 2026",
        source: { label: "Gartner, 2026 (via Lawyers Weekly)", verify: true },
      },
      {
        value: "86% / 17%",
        label: "of general counsel see legal as a significant business contributor, against 17% of other executives",
        source: { label: "Thomson Reuters Institute, State of the Corporate Law Department, 2026" },
      },
    ],
  } satisfies ByAudience<HomeStat[]>,
  close: "Managed legal operations closes the gap with technology and an operations team, instead of more hours from the same people.",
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

export const network = {
  eyebrow: "The member network",
  line: "One operator. A network that gets stronger with every member.",
  link: { label: "See how the network works", href: "/services#network" },
};

export const homeClosing = {
  line: {
    firm: "Practice law. We'll run the operations.",
    corporate: "Lead the legal work. We'll run the operations.",
  } satisfies ByAudience<string>,
  primaryCta: { label: "Start a conversation", href: "/meet" },
  secondaryCta: { label: "Book a meeting", href: "/meet" },
};
