"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Image from "next/image";

export type RotationClip = {
  src: string;
  /** Phone encode, used below 768px. */
  small: string;
  poster: string;
  /** CSS object-position. */
  focus?: string;
  /** Seconds to show before moving on; the whole clip when unset. */
  max?: number;
};

const FADE_MS = 900;
const REDUCED = "(prefers-reduced-motion: reduce)";

function useReducedMotion() {
  return useSyncExternalStore(
    (onChange) => {
      const mq = window.matchMedia(REDUCED);
      mq.addEventListener("change", onChange);
      return () => mq.removeEventListener("change", onChange);
    },
    () => window.matchMedia(REDUCED).matches,
    () => false,
  );
}

/**
 * Full-bleed hero video that plays a list of clips in order and loops,
 * crossfading between them (home hero, 2026-12-01: product walkthrough,
 * person, walkthrough, next person ...).
 *
 * Only the previous (fading out), current and next clip are in the page, so
 * a visitor downloads one clip ahead rather than the whole list. With
 * reduced motion the first clip's poster stays still. If clips fail to load
 * they are skipped; if none can play, the fallback photo shows.
 */
export function HeroRotation({
  clips,
  fallbackImage,
  fallbackFocus,
}: {
  clips: RotationClip[];
  fallbackImage: string;
  fallbackFocus?: string;
}) {
  const [active, setActive] = useState(0);
  const still = useReducedMotion();
  const [failed, setFailed] = useState<Set<number>>(() => new Set());
  const refs = useRef(new Map<number, HTMLVideoElement>());
  const n = clips.length;
  const allFailed = n === 0 || failed.size >= n;

  useEffect(() => {
    const v = refs.current.get(active);
    if (!v || still || allFailed) {
      v?.pause();
      return;
    }
    // Server-rendered markup may lack the muted attribute; autoplay needs it.
    v.muted = true;
    v.currentTime = 0;
    v.play().catch(() => {});
    const item = clips[active];
    const next = () => setActive((i) => (i + 1) % n);
    const onTime = () => {
      const end = Math.min(item.max ?? Infinity, v.duration || Infinity);
      if (n > 1 && v.currentTime >= end - FADE_MS / 1000) next();
    };
    const onEnded = () => (n > 1 ? next() : v.play().catch(() => {}));
    // Pause the clip that is fading out once the crossfade is done.
    const stop = window.setTimeout(() => {
      refs.current.forEach((o, i) => i !== active && o.pause());
    }, FADE_MS);
    v.addEventListener("timeupdate", onTime);
    v.addEventListener("ended", onEnded);
    return () => {
      window.clearTimeout(stop);
      v.removeEventListener("timeupdate", onTime);
      v.removeEventListener("ended", onEnded);
    };
  }, [active, still, allFailed, clips, n]);

  if (allFailed) {
    return (
      <div className="absolute inset-0">
        <Image src={fallbackImage} alt="" fill priority sizes="100vw" className="object-cover" style={{ objectPosition: fallbackFocus }} />
      </div>
    );
  }

  const onError = (i: number) => {
    setFailed((f) => new Set(f).add(i));
    if (i === active) setActive((a) => (a + 1) % n);
  };

  const shown = still ? [0] : [...new Set([(active - 1 + n) % n, active, (active + 1) % n])];

  return (
    <div className="absolute inset-0">
      {shown.map((i) => {
        const clip = clips[i];
        return (
          <video
            key={i}
            ref={(el) => {
              if (el) refs.current.set(i, el);
              else refs.current.delete(i);
            }}
            poster={clip.poster}
            muted
            playsInline
            loop={n === 1}
            preload={i === active || i === (active + 1) % n ? "auto" : "none"}
            className="absolute inset-0 h-full w-full object-cover"
            style={{
              objectPosition: clip.focus ?? "50% 50%",
              opacity: i === active ? 1 : 0,
              transition: `opacity ${FADE_MS}ms ease`,
            }}
          >
            <source src={clip.small} type="video/mp4" media="(max-width: 767px)" />
            {/* The last source's error means no source could play. */}
            <source src={clip.src} type="video/mp4" onError={() => onError(i)} />
          </video>
        );
      })}
    </div>
  );
}
