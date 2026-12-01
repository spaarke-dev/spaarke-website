import type { Metadata } from "next";
import { preconnect, preload } from "react-dom";
import { AudienceProvider } from "@/components/services/audience";
import { isAudience } from "@/components/services/audience-types";
import {
  AiPlatform,
  Capacity,
  HomeClosing,
  HomeHero,
  LegacySystems,
  Model,
  NetworkTeaser,
  Shift,
  Writing,
} from "@/components/home/HomeR2";
import { homeHeroMedia } from "@/content/home/r2";

// Rendered per request: the hero clip is picked on the server (as on
// /services) and `?audience=` is read for the first paint.
export const dynamic = "force-dynamic";

const description =
  "Spaarke delivers managed legal operations on its Legal Operations Intelligence platform: everything other than the lawyering, for law firms and corporate legal departments, in the AI platform your organization chooses.";

export const metadata: Metadata = {
  title: { absolute: "Spaarke: Legal Operations Intelligence and managed legal operations" },
  description,
};

function pickHeroClip(count: number): number | null {
  return count ? Math.floor(Math.random() * count) : null;
}

type Props = { searchParams: Promise<{ audience?: string | string[]; hero?: string | string[] }> };

/** Home, release 2 (2026-11-30). Copy: src/content/home/r2.ts. */
export default async function Home({ searchParams }: Props) {
  const sp = await searchParams;
  const raw = sp.audience;
  // Local preview of product video options (HeroPreview); never on in production.
  const preview = process.env.NODE_ENV !== "production" && typeof sp.hero === "string" ? sp.hero : undefined;
  const value = Array.isArray(raw) ? raw[0] : raw;
  const fromUrl = isAudience(value);
  const { videos } = homeHeroMedia;
  const heroClip = pickHeroClip(videos.length);
  if (heroClip != null) {
    preconnect(new URL(videos[heroClip].src).origin);
    preload(videos[heroClip].poster, { as: "image", fetchPriority: "high" });
  }
  return (
    <AudienceProvider initial={fromUrl ? value : "firm"} fromUrl={fromUrl}>
      <HomeHero clip={heroClip} preview={preview} />
      <Shift />
      <LegacySystems />
      <Model />
      <AiPlatform />
      <Capacity />
      <Writing />
      <NetworkTeaser />
      <HomeClosing />
    </AudienceProvider>
  );
}
