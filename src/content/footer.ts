/**
 * Site footer: brand block, link columns built from the main navigation
 * (footerNav in ./nav), and the social icon row.
 */

import type { ByAudience } from "@/components/services/audience-types";
import { homeHero } from "./home/r2";

export type FooterPartnersPanel = {
  heading: string;
  body: string;
  partners: { name: string; logo: { src: string; alt: string } }[];
};

export type SocialPlatform = "linkedin" | "x" | "medium" | "bluesky" | "substack";

export type SocialLink = {
  label: string;
  href: string;
  platform: SocialPlatform;
};

export type FooterContent = {
  brand: {
    wordmark: { src: string; alt: string };
    /**
     * Under the wordmark, the home hero's lines (owner, 2026-12-07): the
     * category, the audience hook (it follows the Law Firm | Corporate
     * switch), and who it is for.
     */
    tagline: { category: string; hook: ByAudience<string>; audiences: string };
    /**
     * What the name means, the short version (owner, 2026-12-07). The long
     * version is the "The name" section on /about.
     */
    nameMeaning: string;
  };
  partnersPanel: FooterPartnersPanel;
  socialLinks: SocialLink[];
  copyright: string;
};

export const footerContent: FooterContent = {
  brand: {
    wordmark: {
      src: "/brand/logos/spaarke-logo-white.svg",
      alt: "Spaarke",
    },
    tagline: {
      category: "Legal Operations Intelligence",
      // The hero's hook, without its closing period.
      hook: {
        firm: homeHero.hook.firm.replace(/\.$/, ""),
        corporate: homeHero.hook.corporate.replace(/\.$/, ""),
      },
      audiences: "Solutions for law firms and corporate legal departments",
    },
    nameMeaning:
      "Derived from the Greek words speírō (to sow) and arkhē (the first principle from which understanding emerges), Spaarke embodies the belief that intelligence is cultivated through knowledge, experience and innovation.",
  },
  partnersPanel: {
    heading: "Our partners",
    body: "We work alongside technology partners who help build, deploy, and operate Spaarke for our customers.",
    partners: [
      {
        name: "Spark Labs",
        logo: {
          src: "/brand/logos/spark-labs-logo-dark.svg",
          alt: "Spark Labs",
        },
      },
    ],
  },
  socialLinks: [
    {
      label: "LinkedIn",
      href: "https://www.linkedin.com/company/spaarke",
      platform: "linkedin",
    },
    {
      label: "X",
      href: "https://x.com/spaarke",
      platform: "x",
    },
    {
      label: "Medium",
      href: "https://medium.com/@spaarke",
      platform: "medium",
    },
    {
      label: "Bluesky",
      href: "https://bsky.app/profile/spaarke.bsky.social",
      platform: "bluesky",
    },
  ],
  copyright: `© ${new Date().getFullYear()} Spaarke. All rights reserved.`,
};
