"use client";

import { useEffect, useRef, useState } from "react";
import { homeHeroMedia } from "@/content/home/r2";

/**
 * LOCAL PREVIEW ONLY (2026-11-30): the home hero rotation the owner chose,
 * people clips alternating with product screen walkthroughs shown on their
 * own (not composited into a scene). Not for commit as is: the walkthroughs
 * in public/_preview are git-ignored until the screens are final and the
 * encodes are on the blob.
 *
 *   ?hero=system  the walkthroughs only, looping
 *   ?hero=mix     people, system, people, system ... crossfaded in a loop
 */
type Item = { src: string; poster: string; focus?: string; max?: number };

const P = "/_preview/home-hero";
/** One per functional scene; light and dark versions to follow. */
const systems: Item[] = [{ src: `${P}/system.mp4`, poster: `${P}/system.jpg` }];
const people: Item[] = homeHeroMedia.all.map((v) => ({ src: v.src, poster: v.poster, focus: v.focus, max: 8 }));

export const heroPreviews: Record<string, Item[]> = {
  system: systems,
  mix: people.flatMap((p, i) => [p, systems[i % systems.length]]),
};

const FADE_MS = 900;

export function HeroPreview({ mode }: { mode: string }) {
  const items = heroPreviews[mode] ?? heroPreviews.system;
  const [active, setActive] = useState(0);
  const refs = useRef<(HTMLVideoElement | null)[]>([]);

  useEffect(() => {
    const v = refs.current[active];
    if (!v) return;
    v.muted = true;
    v.currentTime = 0;
    v.play().catch(() => {});
    if (items.length === 1) return;
    // Pause the clips that are fading out once the crossfade is done.
    const stop = window.setTimeout(() => {
      refs.current.forEach((o, i) => i !== active && o?.pause());
    }, FADE_MS);
    const item = items[active];
    const next = () => setActive((i) => (i + 1) % items.length);
    const onTime = () => {
      const end = Math.min(item.max ?? Infinity, v.duration || Infinity);
      if (v.currentTime >= end - FADE_MS / 1000) next();
    };
    v.addEventListener("timeupdate", onTime);
    v.addEventListener("ended", next);
    return () => {
      window.clearTimeout(stop);
      v.removeEventListener("timeupdate", onTime);
      v.removeEventListener("ended", next);
    };
  }, [active, items]);

  return (
    <div className="absolute inset-0">
      {items.map((it, i) => (
        <video
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          poster={it.poster}
          src={it.src}
          muted
          playsInline
          loop={items.length === 1}
          preload="auto"
          className="absolute inset-0 h-full w-full object-cover"
          style={{ objectPosition: it.focus ?? "50% 50%", opacity: i === active ? 1 : 0, transition: `opacity ${FADE_MS}ms ease` }}
        />
      ))}
      <span className="font-mono-display absolute bottom-4 right-4 z-20 rounded-full bg-[rgba(10,10,10,0.7)] px-3 py-1 text-[10px] uppercase tracking-[0.16em] text-[rgba(255,255,255,0.8)]">
        Preview: {mode}
      </span>
    </div>
  );
}
