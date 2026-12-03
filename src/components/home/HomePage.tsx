import { preconnect, preload } from "react-dom";
import { AudienceProvider } from "@/components/services/audience";
import type { Audience } from "@/components/services/audience-types";
import {
  AiPlatform,
  Capacity,
  Different,
  Financial,
  HomeClosing,
  HomeHero,
  Model,
  NetworkTeaser,
  Solves,
  Trust,
  WhatIsSpaarke,
  WhyCare,
  Writing,
} from "@/components/home/HomeR2";
import { homeHeroMedia } from "@/content/home/r2";

/**
 * The home page body, shared by `/` (audience from `?audience=` or the
 * visitor's remembered choice) and the audience links `/lawfirm` and
 * `/corporate` (which render that audience on the first paint and set the
 * site-wide Law Firm | Corporate switch to it).
 */
export function HomePage({ initial, fromUrl }: { initial: Audience; fromUrl: boolean }) {
  // The rotation always opens on its first clip: fetch that poster early.
  const first = homeHeroMedia.clips[0];
  if (first) {
    preconnect(new URL(first.src).origin);
    preload(first.poster, { as: "image", fetchPriority: "high" });
  }
  return (
    <AudienceProvider initial={initial} fromUrl={fromUrl}>
      <HomeHero />
      <WhatIsSpaarke />
      <WhyCare />
      <Solves />
      <Model />
      <Financial />
      <Different />
      <AiPlatform />
      <Trust />
      <Capacity />
      <Writing />
      <NetworkTeaser />
      <HomeClosing />
    </AudienceProvider>
  );
}
