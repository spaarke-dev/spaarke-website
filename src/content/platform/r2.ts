/**
 * Platform page, release 2 (mockup, 2026-12-02). Brings the page in line with
 * home R2: the ontology and Legal IQ lead, the AI story is the customer's AI
 * platform with governed actions, Microsoft is named only in the deployment
 * section, and the page offers both ways to buy.
 *
 * Platform page instructions (2026-12-03): hero, what Spaarke does, why a
 * platform, how it works, modules (six, Decision Intelligence second), Spaarke
 * AI, your data, deployment, two ways to work with Spaarke, the network,
 * closing. Slots typed ByAudience change with the Law Firm |
 * Corporate switch; the rest is the same for both.
 */
import { capabilitiesContent, type Capability } from "@/content/home/capabilities";
import type { ByAudience } from "@/components/services/audience-types";

import aiMonitoring from "../../../resources/screenshots/decision-intelligence/ai-powered-monitoring-light.png";
import policyRules from "../../../resources/screenshots/decision-intelligence/policy-rules-light.png";
import decisionHistory from "../../../resources/screenshots/decision-intelligence/decision-history-light.png";
import decideLine from "../../../resources/screenshots/platform/decide-line.png";
import outlookSave from "../../../resources/screenshots/documents/outlook-save-to-spaarke-light.png";
import type { StaticImageData } from "next/image";

const BLOB = "https://stspaarkewebsite.blob.core.windows.net/videos/platform/hero";

export const platformHero = {
  eyebrow: "Legal Operations Intelligence platform",
  /** Two lines: the first in the primary dark color, the second in grey. */
  headline: {
    firm: ["The platform that runs your firm.", "Everything except the lawyering."],
    corporate: ["The platform behind your legal function.", "Faster for the business. Controlled by legal."],
  } satisfies ByAudience<[string, string]>,
  /** Under the headline, as on the Managed Operations hero (2026-12-03). */
  sub: {
    firm: "The technology at the center of Managed Legal Operations: one system of record for your firm’s work, with AI that runs in the tools your lawyers already use.",
    corporate:
      "The technology at the center of Managed Legal Operations: one system of record for your department’s work, with AI that runs in the tools your team already uses.",
  } satisfies ByAudience<string>,
  primaryCta: { label: "Start a conversation", href: "/meet" },
  secondaryCta: { label: "See how it works", href: "#how-it-works" },
};

export interface ValueCard {
  label: string;
  lead: string;
  body: string;
  visual: "connect" | "decide" | "run";
}

/**
 * Block 2, straight after the hero. A three-part promise, one part per card,
 * in the hero's dark-then-grey treatment.
 */
export const whatSpaarkeDoes = {
  id: "what-spaarke-does",
  eyebrow: "What Spaarke does",
  /** One beat per line, one per card: the first two dark, the last in grey. */
  title: ["Connect your systems.", "Put AI to work.", "Run it your way."] as [string, string, string],
  cards: [
    {
      label: "Connect",
      lead: "Your systems, one view.",
      body: "Spaarke links document management, email, billing and finance, so the whole matter is in one place. Nothing you rely on is replaced.",
      visual: "connect",
    },
    {
      label: "Decide",
      lead: "AI proposes. People decide.",
      body: "AI works in the tools you choose, on your own data and rules. Every action is logged with its evidence and who approved it.",
      visual: "decide",
    },
    {
      label: "Run",
      lead: "Yours to host, or ours to run.",
      body: "Hosted by Spaarke or in your own Microsoft 365 environment. Or let Spaarke run the operations for you.",
      visual: "run",
    },
  ] satisfies ValueCard[],
  decideImage: { image: decideLine, alt: "A Spaarke invoice line: the AI flags a timekeeper not on the roster, and the reviewer decides to accept, reduce or disallow" },
};

export interface WhyStat {
  figure: string;
  line: string;
  /** A second, smaller figure under the line. */
  extra?: string;
  source: string;
}

/**
 * Block 3. Three figures on the page background, then the closing line as the
 * bridge to the rest of the page.
 */
export const whyPlatform = {
  id: "why-platform",
  eyebrow: "Why a platform, why now",
  /** Two lines: the first in the primary dark color, the second in grey. */
  title: {
    firm: ["Lawyers have taken up AI.", "The firm’s operations have not kept pace."],
    corporate: ["More work for legal.", "The same team to do it."],
  } satisfies ByAudience<[string, string]>,
  stats: {
    firm: [
      {
        figure: "28%",
        line: "of legal professionals use generative AI every day",
        extra: "70% of law-firm attorneys use AI at least weekly",
        source: "8am Legal Industry Report, 2026; vendor-sourced. Law360 Pulse, 2026",
      },
      {
        figure: "9.7%",
        line: "rise in law firm technology spending in 2025",
        source: "Thomson Reuters Institute and Georgetown Law, 2026",
      },
      {
        figure: "No. 1",
        line: "non-billable task at midsize firms: entering the same data in several systems, named by 40%",
        source: "Actionstep, 2025 US Midsize Law Firm Priorities Report; vendor survey",
      },
    ],
    corporate: [
      {
        figure: "56%",
        line: "of legal teams take a week or more to close standard contracts such as NDAs",
        source: "SpotDraft, 2025; vendor-sourced",
      },
      {
        figure: "64%",
        line: "of in-house teams expect to rely less on outside counsel because of generative AI: a chance to bring work in house",
        source: "ACC and Everlaw, 2025",
      },
      {
        figure: "63%",
        line: "of chief legal officers expect headcount to stay level",
        source: "ACC, 2026",
      },
    ],
  } as ByAudience<WhyStat[]>,
  close: "More tools and more AI don’t fix this. Connected data, shared rules and an operation to run them do.",
};

export const howItWorks = {
  id: "how-it-works",
  eyebrow: "How it works",
  title: "Built on a model of legal work, not a stack of tools.",
  intro:
    "Spaarke is built on an ontology: one model of the matters, documents, requests, obligations, spend and decisions a legal team works on, the relationships among them, and the actions the team may take under rules it sets.",
  diagramTitle: "One model, from the systems you keep to the AI your people use",
  /** Top to bottom, as drawn. */
  top: {
    label: "Where your people ask and act",
    items: ["Microsoft 365 Copilot", "ChatGPT", "Claude", "Outlook, Word and Teams", "Your own agents"],
  },
  layers: [
    {
      n: "03",
      kicker: "Action",
      title: "Governed actions",
      body: "AI proposes, people confirm, and every action is recorded with its evidence and who approved it.",
    },
    {
      n: "02",
      kicker: "Intelligence",
      title: "Legal IQ",
      body: "Data, memory and inference on one model: the operational record, the team's institutional history, and AI directed at both.",
    },
    {
      n: "01",
      kicker: "Foundation",
      title: "The ontology",
      body: "Matters, documents, requests, obligations, spend and decisions, and the relationships among them, bound to the systems where the data lives.",
    },
  ],
  base: {
    label: "Integrates and extends the systems you keep",
    items: ["Document management", "E-billing", "Contracts", "Practice management", "Email and Teams", "Finance"],
    note: "Each system stays the record for what it holds. Where a team has no system for the work, Spaarke supplies the record.",
  },
  modulesLabel: "Six capability modules on one model",
  reading: { label: "The Legal Operations Intelligence Ontology", href: "/why-spaarke/legal-operations-ontology" },
};

/**
 * Website v4 (revision brief, 2026-12-08): the module section leads with work
 * getting done. One task end to end, then the modules grouped by the problem
 * a visitor has, then the six modules as before.
 */
export const capabilitiesHead = {
  eyebrow: "Capabilities",
  title: "One record. Governed AI. Accountable execution.",
  intro:
    "Every module works from the same model, so a matter carries its documents, emails, tasks, workspace, budget, counsel performance and decisions with it. Here is one piece of work, start to finish.",
};

export type TaskStep = { n: string; title: string; body: string; image: StaticImageData; alt: string };

export const taskWalkthrough = {
  title: "One task, start to finish",
  /** Every screen is the product with fictional demonstration data. */
  label: "Product screens with demonstration data",
  steps: [
    {
      n: "01",
      title: "Classify the correspondence",
      body: "An email arrives in Outlook. Spaarke files it to the right matter, with its attachments, and records what it is.",
      image: outlookSave,
      alt: "Saving an email from Outlook to a Spaarke matter",
    },
    {
      n: "02",
      title: "Validate it against your rules",
      body: "Rules your team wrote in plain language check what came in: billing guidelines, deadlines, approvals.",
      image: policyRules,
      alt: "A Spaarke policy rule: its condition, wording, decision plan and action rate",
    },
    {
      n: "03",
      title: "Review the exceptions",
      body: "Anything a rule flags lands in one worklist for the right person, with a summary of what needs a decision.",
      image: aiMonitoring,
      alt: "The Spaarke Worklist: items to decide and to do, with a summary written by the assistant",
    },
    {
      n: "04",
      title: "Update the matter",
      body: "The person decides. The decision, its evidence and who approved it are recorded on the matter for the next reviewer.",
      image: decisionHistory,
      alt: "A Spaarke decision record: the decision, the amounts and the line decisions, before it is recorded",
    },
  ] satisfies TaskStep[],
};

/** The modules by the problem a visitor brings; each links to its module below. */
export const problemGroups = {
  title: "Start from the problem",
  groups: [
    { problem: "Manage work", modules: ["matter-management", "collaboration"] },
    { problem: "Understand information", modules: ["documents-email"] },
    { problem: "Execute processes", modules: ["decision-intelligence", "ai-automation"] },
    { problem: "Measure performance", modules: ["spend-performance"] },
  ],
};

/**
 * The three strongest features per module (the full list is 25). The Matter
 * Management module opens on the Daily Briefing loop, the first of the
 * product loops; the others keep their screenshots for now.
 */
const PICK: Record<string, string[]> = {
  "matter-management": ["daily-briefings", "matter-records", "smart-to-do"],
  "documents-email": ["document-records", "find-similar", "email-capture"],
  collaboration: ["secure-workspaces", "outside-counsel-access", "word-co-creation"],
  "ai-automation": ["matter-summaries", "m365-copilot", "playbooks"],
  "spend-performance": ["counsel-metrics", "matter-report-cards", "budget-tracking"],
};

const VIDEOS: Record<string, { src: string; small: string; poster: string }> = {
  "daily-briefings": {
    src: `${BLOB}/v1/platform-1.mp4`,
    small: `${BLOB}/v1/platform-1-sm.mp4`,
    poster: `${BLOB}/v1/platform-1.jpg`,
  },
};

/** Copy changes for this page. */
const RENAME: Record<string, { name?: string; description?: string }> = {
  "m365-copilot": {
    name: "Works in your AI platform",
    description:
      "Ask about any matter from Microsoft 365 Copilot, ChatGPT or Claude, with answers grounded in the Spaarke record.",
  },
};

type ModuleCopy = Record<string, { name?: string; description?: string }>;

const MODULE_COPY: ModuleCopy = {
  "ai-automation": {
    description:
      "AI summaries, AI in the platform your organization chooses, and event-driven playbooks: operational intelligence that runs in the background.",
  },
  "spend-performance": {
    description:
      "The financial and operational truth about every matter and every firm: invoicing and e-billing, budgets, OCG compliance, and outcomes.",
  },
};

/** Law firm view: the Matter Management module is Case Management. */
const FIRM_COPY: ModuleCopy = {
  "matter-management": {
    name: "Case Management",
    description:
      "A unified system for managing cases with complete visibility into work, documents, collaboration, and external counsel.",
  },
};

/**
 * The second module, after Case / Matter Management. Screenshots: the Worklist (platform
 * hero loop 6), a policy rule in Ontology admin, and the Confirm step of
 * Decide invoice (loop 7).
 */
const DECISION_INTELLIGENCE: Capability = {
  id: "decision-intelligence",
  name: "Decision Intelligence",
  description:
    "Rules your team sets turn what Spaarke finds into decisions for the right person, and each decision is kept with its evidence.",
  tagline: "So every decision has a reason, and the reason stays on file.",
  features: [
    {
      id: "ai-monitoring",
      name: "AI-powered monitoring",
      description:
        "Spaarke watches matters, invoices and correspondence, and gathers what needs a decision into one worklist, with a summary of what is due.",
      screenshot: { image: aiMonitoring, alt: "The Spaarke Worklist: items to decide and to do, with a summary written by the assistant" },
    },
    {
      id: "policy-rules",
      name: "Policy rules signal decisions",
      description:
        "Your team sets each rule in plain language: what to watch for, what the message says, and which actions to offer. Every rule shows how often it fires and how often people act on it.",
      screenshot: { image: policyRules, alt: "A Spaarke policy rule: its condition, wording, decision plan and action rate" },
    },
    {
      id: "decision-history",
      name: "Actions provide decision history",
      description:
        "Each action records what was decided, the evidence behind it, and who approved it. The history stays with the work, so the next reviewer starts from what was already decided.",
      screenshot: { image: decisionHistory, alt: "A Spaarke decision record: the decision, the amounts and the line decisions, before it is recorded" },
    },
  ],
};

function modules(extra: ModuleCopy): Capability[] {
  const list = capabilitiesContent.capabilities.map((cap) => ({
    ...cap,
    ...MODULE_COPY[cap.id],
    ...extra[cap.id],
    features: (PICK[cap.id] ?? cap.features.map((f) => f.id))
      .map((id) => cap.features.find((f) => f.id === id))
      .filter((f): f is Capability["features"][number] => Boolean(f))
      .map((f) => ({ ...f, ...RENAME[f.id], ...(VIDEOS[f.id] ? { video: VIDEOS[f.id] } : {}) })),
  }));
  const at = list.findIndex((c) => c.id === "matter-management") + 1;
  return [...list.slice(0, at), DECISION_INTELLIGENCE, ...list.slice(at)];
}

export const platformCapabilities: ByAudience<Capability[]> = {
  firm: modules(FIRM_COPY),
  corporate: modules({}),
};

export const moduleLinks: ByAudience<{ id: string; name: string }[]> = {
  firm: platformCapabilities.firm.map((c) => ({ id: c.id, name: c.name })),
  corporate: platformCapabilities.corporate.map((c) => ({ id: c.id, name: c.name })),
};

export const spaarkeAi = {
  eyebrow: "Spaarke AI",
  title: "AI built into the system, in the AI platform you choose.",
  intro:
    "Spaarke works in Microsoft 365 Copilot, ChatGPT, Claude and your own agents, and gives each the same grounded record and the same rules.",
  modes: [
    {
      kicker: "Generative",
      verbs: "Summarize · Draft · Analyze",
      body: "Summaries, drafts and analysis grounded in the matter's documents, precedents and prior work.",
    },
    {
      kicker: "Agentic",
      verbs: "Monitor · Decide · Route",
      body: "Agents watch deadlines, invoices and requests, and route each one to the right person with the evidence attached.",
    },
    {
      kicker: "Autonomous",
      verbs: "Execute workflows end to end",
      body: "Playbooks run routine work from start to finish, and people confirm the decisions that matter.",
    },
  ],
  points: [
    {
      title: "Your model can change. Your record stays.",
      body: "A change of AI model or provider leaves the ontology, the governed actions and the decision record in place.",
    },
    {
      title: "Every action is on the record.",
      body: "AI proposes and people confirm. Each action is recorded with its evidence and who approved it.",
    },
  ],
  /** Under the two callouts. */
  modelLine: "Spaarke works with the AI you choose. Your use of frontier AI models is not used to train them.",
  reading: [
    { label: "What Attorneys Need to Know About AI Architecture", href: "/why-spaarke/what-attorneys-need-to-know-about-ai" },
    { label: "Microsoft Is Now the Platform for Legal AI", href: "/why-spaarke/microsoft-is-now-the-platform-for-legal-ai" },
  ],
};

/** Block 8. */
export const yourData = {
  id: "your-data",
  title: "Your data, your knowledge.",
  points: {
    firm: [
      "Client data stays segregated in your environment.",
      "Your firm’s practices, standards and proprietary processes stay yours.",
      "General methods that work across the network improve the platform for everyone. Your use of frontier AI models is not used to train them.",
      "Each connected system remains the record for its own data. You can run the platform in your own Microsoft 365 environment.",
    ],
    corporate: [
      "Company data stays segregated in your environment.",
      "Your department’s playbooks, standards and processes stay yours.",
      "General methods that work across the network improve the platform for everyone. Your use of frontier AI models is not used to train them.",
      "Each connected system remains the record for its own data. You can run the platform in your own Microsoft 365 environment.",
    ],
  } satisfies ByAudience<string[]>,
};

/** Block 11, text only. */
export const platformNetwork = {
  id: "network",
  eyebrow: "The network",
  title: "One operator. A network that gets stronger with every member.",
  body: "Methods that work across the network improve the platform for every member. Your own practices stay yours.",
};

export const twoWays = {
  eyebrow: "Two ways to work with Spaarke",
  title: "License the platform, or let Spaarke run it.",
  ways: [
    {
      title: "Run it yourself",
      body: {
        firm: "License the Legal Operations Intelligence platform, hosted by Spaarke or run in your own Microsoft 365 environment, with legal engineers to set it up.",
        corporate:
          "License the Legal Operations Intelligence platform, hosted by Spaarke or run in your own Microsoft 365 environment, with legal engineers to set it up.",
      } satisfies ByAudience<string>,
      link: { label: "Start a conversation", href: "/meet" },
      primary: true,
    },
    {
      title: "Let Spaarke run it",
      body: {
        firm: "Managed Legal Operations: the technology, people and process behind your practice, through a dedicated MSO run by Spaarke, at a fixed or per-unit fee. Technology development and investment are handled as part of the managed legal operations platform, under a long-term service agreement. The MSO does not practice law, share in your legal fees, or direct legal judgment.",
        corporate:
          "Managed Legal Operations: the technology, people and process behind your legal function, run by Spaarke’s operations team, at a fixed or per-unit fee. Technology development and investment are handled as part of the managed legal operations platform, under a long-term service agreement. Your lawyers keep every legal decision.",
      } satisfies ByAudience<string>,
      link: { label: "See Managed Legal Operations", href: "/services" },
      primary: false,
    },
  ],
};

export const platformClosing = {
  lines: ["A single system for legal work, data, and decisions.", "Not another tool. A new way to run legal."],
  /** One primary button label site-wide (2026-12-03). The hero keeps its own. */
  primaryCta: { label: "Start a conversation", href: "/meet" },
  secondaryCta: { label: "See Managed Legal Operations", href: "/services" },
};
