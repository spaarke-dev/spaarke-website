/**
 * Platform page, release 2 (mockup, 2026-12-02). Brings the page in line with
 * home R2: the ontology and Legal IQ lead, the AI story is the customer's AI
 * platform with governed actions, Microsoft is named only in the deployment
 * section, and the page offers both ways to buy.
 *
 * Section order: hero, how it works, capabilities, Spaarke AI, deployment,
 * two ways to work with Spaarke, closing.
 */
import { capabilitiesContent, type Capability } from "@/content/home/capabilities";

const BLOB = "https://stspaarkewebsite.blob.core.windows.net/videos/platform/hero";

export const platformHero = {
  eyebrow: "Legal Operations Intelligence platform",
  line: "All your legal work, connected.",
  primaryCta: { label: "Get started", href: "/meet" },
  secondaryCta: { label: "See how it works", href: "#how-it-works" },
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
  modulesLabel: "Five capability modules on one model",
  reading: { label: "The Legal Operations Intelligence Ontology", href: "/why-spaarke/legal-operations-ontology" },
};

export const capabilitiesHead = {
  eyebrow: "Capabilities",
  title: "Five modules, one record.",
  intro:
    "Every module works from the same model, so a matter carries its documents, emails, tasks, workspace, budget and counsel performance with it.",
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

const MODULE_COPY: Record<string, { description?: string }> = {
  "ai-automation": {
    description:
      "AI summaries, AI in the platform your organization chooses, and event-driven playbooks: operational intelligence that runs in the background.",
  },
};

export const platformCapabilities: Capability[] = capabilitiesContent.capabilities.map((cap) => ({
  ...cap,
  ...MODULE_COPY[cap.id],
  features: (PICK[cap.id] ?? cap.features.map((f) => f.id))
    .map((id) => cap.features.find((f) => f.id === id))
    .filter((f): f is Capability["features"][number] => Boolean(f))
    .map((f) => ({ ...f, ...RENAME[f.id], ...(VIDEOS[f.id] ? { video: VIDEOS[f.id] } : {}) })),
}));

export const moduleLinks = capabilitiesContent.capabilities.map((c) => ({ id: c.id, name: c.name }));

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
  reading: [
    { label: "What Attorneys Need to Know About AI Architecture", href: "/why-spaarke/what-attorneys-need-to-know-about-ai" },
    { label: "Microsoft Is Now the Platform for Legal AI", href: "/why-spaarke/microsoft-is-now-the-platform-for-legal-ai" },
  ],
};

export const twoWays = {
  eyebrow: "Two ways to work with Spaarke",
  title: "License the platform, or let Spaarke run it.",
  ways: [
    {
      title: "Run it yourself",
      body: "License the Legal Operations Intelligence platform, hosted by Spaarke or run in your own Microsoft environment, with legal engineers to set it up.",
      link: { label: "Start a conversation", href: "/meet" },
      primary: true,
    },
    {
      title: "Let Spaarke run it",
      body: "Managed legal operations through a dedicated MSO, at a fixed or per-unit price, with no upfront investment.",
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
