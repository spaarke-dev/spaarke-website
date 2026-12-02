"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import Image from "next/image";
import { hero } from "@/app/services/content";

/** A hero's clips. The fallback photo is optional when the page passes its own `fallback`. */
export type HeroClipSet = {
  videos: { src: string; small: string; poster: string; focus: string }[];
  fallbackImage?: string;
  fallbackFocus?: string;
  interim?: boolean;
};

/**
 * A tilted screen: the IsometricScroller's stage angle (rotateX 38deg,
 * rotateZ 18deg) on one 16:10 frame, set a little left and down so the side
 * pane of the app stays on screen. 16:9 clips are cropped to 16:10 at `focus`.
 */
const TILTED: CSSProperties = {
  top: "10%",
  left: "-4%",
  width: "100%",
  aspectRatio: "16 / 10",
  borderRadius: 14,
  boxShadow: "0 40px 90px -20px rgba(20,24,40,0.35), 0 0 0 1px rgba(20,24,40,0.08)",
  transform: "perspective(1400px) rotateX(38deg) rotateZ(18deg)",
};

/**
 * Background media for the hero: a muted, looping video set behind the right
 * side of the hero, like the Platform hero's backdrop. The hero adds the dark
 * wash and glow on top.
 *
 * One clip is picked at random on each page load (review round 3). The page
 * picks it on the server and passes `clip`, so the video and poster are in the
 * first HTML and start downloading before the scripts load (2026-11-23; the
 * pick used to happen after mount, which held the download back until the
 * scripts arrived). Playback starts once the page is interactive.
 *
 * Phones get a 640x360 copy (the video sits under a dark wash there); wider
 * screens get the 1280x720 file. The poster is the clip's first frame. The
 * clips come from Azure blob storage (HERO_MEDIA in content.ts); if none can
 * load, the component shows the fallback photo. Under reduced motion the
 * video stays paused on its first frame.
 */
export function HeroMedia({
  clip,
  media = hero.media,
  fullBleed = false,
  fallback,
  tilt = false,
}: {
  clip: number | null;
  /**
   * Show the clip as a screen tilted at the isometric angle of the Platform
   * hero's original scroller, instead of filling the box.
   */
  tilt?: boolean;
  /** Fill the whole hero (home's centered layout) instead of the right two-thirds. */
  fullBleed?: boolean;
  /** The clip set; defaults to the Services hero's. The home page passes its own subset. */
  media?: HeroClipSet;
  /** Shown instead of the fallback photo when no clip can play (the Platform hero keeps its animated backdrop). */
  fallback?: ReactNode;
}) {
  const { videos, fallbackImage, fallbackFocus, interim } = media;
  const ref = useRef<HTMLVideoElement | null>(null);
  const video = clip == null ? null : (videos[clip] ?? null);
  const [failed, setFailed] = useState(video == null);

  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    // A source can fail before the page is interactive, when no onError
    // handler is attached yet: NETWORK_NO_SOURCE means none could play.
    if (v.networkState === HTMLMediaElement.NETWORK_NO_SOURCE) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setFailed(true);
      return;
    }
    // Server-rendered markup may lack the muted attribute; autoplay needs it.
    v.muted = true;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => {
      if (mq.matches) v.pause();
      else v.play().catch(() => {});
    };
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, [video]);

  return (
    <div className={fullBleed ? "absolute inset-0" : "absolute inset-0 lg:left-auto lg:w-[68%]"}>
      {failed && fallback ? (
        fallback
      ) : failed && fallbackImage ? (
        <Image
          src={fallbackImage}
          alt=""
          fill
          priority
          sizes={fullBleed ? "100vw" : "(min-width: 1024px) 68vw, 100vw"}
          className="object-cover"
          style={{ objectPosition: fallbackFocus }}
        />
      ) : video ? (
        <video
          key={video.src}
          ref={ref}
          poster={video.poster}
          muted
          loop
          playsInline
          preload="auto"
          className={tilt ? "absolute h-auto object-cover" : "h-full w-full object-cover"}
          style={tilt ? { ...TILTED, objectPosition: video.focus } : { objectPosition: video.focus }}
        >
          <source src={video.small} type="video/mp4" media="(max-width: 767px)" />
          {/* The last source's error means no source could play. */}
          <source src={video.src} type="video/mp4" onError={() => setFailed(true)} />
        </video>
      ) : null}
      {interim && failed ? (
        <span className="font-mono-display absolute bottom-4 right-4 rounded-full bg-[rgba(10,10,10,0.7)] px-3 py-1 text-[10px] uppercase tracking-[0.16em] text-[rgba(255,255,255,0.8)]">
          Interim image
        </span>
      ) : null}
    </div>
  );
}
