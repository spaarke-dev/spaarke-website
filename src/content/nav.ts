/**
 * Site navigation content.
 *
 * Top nav: spaarke wordmark + left page links + right action links +
 * the site-wide Law Firm | Corporate switch (SiteHeader). The "Get
 * access" pill left the header on 2026-11-23; /access-request stays
 * reachable from the Platform page. "Managed Services" (was "Services")
 * moved to the first link on 2026-11-30.
 */

export type NavLink = {
  label: string;
  href: string;
  /** Opens a sub-menu instead of going straight to `href` (desktop and phone). */
  menu?: NavMenu;
};

export type NavMenuItem = {
  label: string;
  href: string;
  description?: string;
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
    description:
      "The business side of legal, run for you through a dedicated MSO.",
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

export const navLinks: { left: NavLink[]; right: NavLink[] } = {
  left: [],
  right: [
    { label: "Managed Services", href: "/services", menu: servicesMenu },
    { label: "Platform", href: "/platform", menu: platformMenu },
    { label: "Why Spaarke", href: "/why-spaarke" },
    { label: "Contact us", href: "/contact" },
    { label: "Sign in", href: "/signin" },
  ],
};

export const logo = {
  src: "/brand/logos/spaarke-logo-white.svg",
  alt: "Spaarke",
  href: "/",
};
