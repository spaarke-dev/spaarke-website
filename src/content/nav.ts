/**
 * Site navigation content.
 *
 * Top nav: spaarke wordmark + left page links + right action links +
 * the site-wide Law Firm | Corporate switch (SiteHeader). The "Get
 * access" pill left the header on 2026-11-23; /access-request stays
 * reachable from the Platform page. "Managed Services" (was "Services")
 * moved to the first link on 2026-11-30, and became "Managed Operations"
 * on 2026-12-03: the category is managed legal operations, set apart from
 * legal managed services, so the label leads with operations, not services.
 */
import type { ByAudience } from "@/components/services/audience-types";
import { areas, series } from "@/content/why-spaarke/areas";

export type NavLink = {
  label: string;
  href: string;
  /** Opens a sub-menu instead of going straight to `href` (desktop and phone). */
  menu?: NavMenu;
};

/** Plain text, or law firm and corporate versions picked by the site switch. */
export type NavText = string | ByAudience<string>;

export type NavMenuItem = {
  label: NavText;
  href: string;
  description?: NavText;
  /** Also sets the site-wide Law Firm | Corporate choice when followed. */
  audience?: "firm" | "corporate";
};

export type NavMenu = {
  /** The parent page, shown first in the panel. */
  overview: NavMenuItem;
  groups: { title: string; items: NavMenuItem[] }[];
};

/**
 * Sub-menus (mockup, 2026-12-02). Items link to sections of the parent page
 * for now; module and service pages would replace the anchors as they are
 * built.
 */
const platformMenu: NavMenu = {
  overview: {
    label: "Platform overview",
    href: "/platform",
    description:
      "The Legal Operations Intelligence platform: one model of legal work, connected.",
  },
  groups: [
    {
      title: "How it works",
      items: [
        {
          label: "The ontology and Legal IQ",
          href: "/platform#how-it-works",
          description: "One model, from your systems to your AI",
        },
        {
          label: "Spaarke AI",
          href: "/platform#spaarke-ai",
          description: "In the AI platform you choose",
        },
        {
          label: "Deployment and security",
          href: "/platform#deployment",
          description: "Hosted by Spaarke or in your tenant",
        },
        {
          label: "Two ways to work with Spaarke",
          href: "/platform#two-ways",
          description: "License it, or let Spaarke run it",
        },
      ],
    },
    {
      title: "Modules",
      items: [
        {
          label: "Matter Management",
          href: "/platform#matter-management",
          description: "Matters, briefings and tasks",
        },
        {
          label: "Decision Intelligence",
          href: "/platform#decision-intelligence",
          description: "Worklist, policy rules and decision records",
        },
        {
          label: "Documents & Email",
          href: "/platform#documents-email",
          description: "Every document and email on the record",
        },
        {
          label: "Collaboration",
          href: "/platform#collaboration",
          description: "Secure workspaces with outside counsel",
        },
        {
          label: "AI & Automation",
          href: "/platform#ai-automation",
          description: "Summaries, AI platforms and playbooks",
        },
        {
          label: "Spend & Performance",
          href: "/platform#spend-performance",
          description: "Budgets, invoices and counsel metrics",
        },
      ],
    },
  ],
};

const servicesMenu: NavMenu = {
  overview: {
    label: "Managed Legal Operations",
    href: "/services",
    description: "The business side of legal, run for you by Spaarke.",
  },
  groups: [
    {
      title: "Managed Legal Operations",
      items: [
        {
          label: "Why now",
          href: "/services#why-now",
          description: "What is changing in the business of law",
        },
        {
          label: "What it is",
          href: "/services#what-is-mlo",
          description: "The MSO structure and the service",
        },
        {
          label: "The financial opportunity",
          href: "/services#financial-opportunity",
          description: "What it is worth to you",
        },
        {
          label: "The member network",
          href: "/services#network",
          description: "The operating company and its members",
        },
        {
          label: "How we work with you",
          href: "/services#approach",
          description: "Design, implement, operate",
        },
      ],
    },
    {
      title: "Who it's for",
      items: [
        {
          label: "For law firms",
          href: "/services?audience=firm",
          audience: "firm",
        },
        {
          label: "For legal departments",
          href: "/services?audience=corporate",
          audience: "corporate",
        },
        {
          label: "Design Partner Program",
          href: "/design-partners",
          description: "Shape Spaarke with us",
        },
      ],
    },
  ],
};

/**
 * Why Spaarke (owner, 2026-12-02): the library by topic area, named in the
 * visitor's terms, plus the series. Areas filter the library on the page.
 */
const whySpaarkeMenu: NavMenu = {
  overview: {
    label: "The Spaarke library",
    href: "/why-spaarke",
    description: "What we have learned about running legal, and an assistant that answers from all of it.",
  },
  groups: [
    {
      title: "Topics",
      items: areas.map((a) => ({
        label: a.label,
        href: `/why-spaarke?area=${a.id}#library`,
        description: a.description,
      })),
    },
    {
      title: "Series",
      items: [
        { label: series.label, href: `/why-spaarke?area=${series.id}#library`, description: series.description },
        {
          label: "The Spaarke Method",
          href: "/why-spaarke/the-spaarke-method",
          description: "Envision, design, build, deploy and manage",
        },
        { label: "Ask the library", href: "/why-spaarke#library", description: "Ask a question, get a cited answer" },
      ],
    },
  ],
};

export const navLinks: { left: NavLink[]; right: NavLink[] } = {
  left: [],
  right: [
    { label: "Managed Operations", href: "/services", menu: servicesMenu },
    { label: "Platform", href: "/platform", menu: platformMenu },
    { label: "Why Spaarke", href: "/why-spaarke", menu: whySpaarkeMenu },
    { label: "Contact us", href: "/contact" },
    { label: "Sign in", href: "/signin" },
  ],
};

/**
 * Footer link columns (owner, 2026-12-07: the footer had only About, Privacy
 * and Terms). Built from the menus above, so the footer stays in step with
 * the header: each column is the menu's overview page plus its main group.
 */
function group(menu: NavMenu, title: string): NavMenuItem[] {
  return menu.groups.find((g) => g.title === title)?.items ?? [];
}

export const footerNav: { heading: string; links: NavMenuItem[] }[] = [
  {
    heading: "Managed Operations",
    links: [
      servicesMenu.overview,
      ...group(servicesMenu, "Managed Legal Operations"),
      ...group(servicesMenu, "Who it's for").filter((i) => i.href === "/design-partners"),
    ],
  },
  {
    heading: "Platform",
    links: [platformMenu.overview, ...group(platformMenu, "How it works")],
  },
  {
    heading: "Why Spaarke",
    links: [whySpaarkeMenu.overview, ...group(whySpaarkeMenu, "Series")],
  },
  {
    heading: "Company",
    links: [
      { label: "About", href: "/about" },
      { label: "Contact us", href: "/contact" },
      { label: "Book a meeting", href: "/meet" },
      { label: "Sign in", href: "/signin" },
      { label: "Privacy", href: "/privacy" },
      { label: "Terms", href: "/terms" },
    ],
  },
];

export const logo = {
  src: "/brand/logos/spaarke-logo-white.svg",
  alt: "Spaarke",
  href: "/",
};
