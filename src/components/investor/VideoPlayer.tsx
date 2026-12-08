"use client";

import { useState } from "react";
import { fileUrl, trackView } from "./client";

/**
 * The welcome video (investor raise FR-07). The private file is fetched only
 * when they press play, through a link that lasts two hours.
 */
export function VideoPlayer({ firstName }: { firstName: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function play() {
    setBusy(true);
    setError("");
    const r = await fileUrl("video");
    setBusy(false);
    if (!r.ok) {
      setError(r.error);
      return;
    }
    setUrl(r.url);
  }

  if (url) {
    return (
      <video
        src={url}
        controls
        autoPlay
        playsInline
        preload="metadata"
        onPlay={() => trackView("video")}
        className="aspect-video w-full rounded-2xl bg-black"
      >
        Your browser cannot play this video.
      </video>
    );
  }
  return (
    <div>
      <button
        type="button"
        onClick={play}
        disabled={busy}
        aria-label={`Play the video from Ralph for ${firstName}`}
        className="group relative flex aspect-video w-full items-center justify-center overflow-hidden rounded-2xl bg-[#0a0a0a] text-white"
      >
        <span
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-[2px]"
          style={{ background: "linear-gradient(90deg,#000BFF,#00F7FF,#1AFF00,#DBFF00,#FFD200,#FF9400,#FF4600)" }}
        />
        <span className="flex h-16 w-16 items-center justify-center rounded-full bg-white/95 transition-transform group-hover:scale-105">
          <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M8 5v14l11-7z" fill="#0a0a0a" />
          </svg>
        </span>
        <span className="absolute bottom-5 left-6 text-sm text-white/80">{busy ? "Loading…" : "A word from Ralph"}</span>
      </button>
      {error && (
        <p role="alert" className="mt-3 text-sm text-[#b42318]">
          {error}
        </p>
      )}
    </div>
  );
}
