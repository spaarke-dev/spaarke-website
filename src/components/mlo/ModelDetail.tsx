"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useAudience } from "@/components/services/audience";
import { StructureDiagram } from "@/components/services/StructureDiagram";
import { structure } from "@/app/services/content";
import { LINE_WE_HOLD, modelDetail } from "@/content/mlo";

/**
 * "How the model works" (owner, 2026-12-08): the model section leads with the
 * practice, and the structure sits behind this button. It opens a native
 * modal dialog in place: the page behind is inert, focus stays inside, and
 * Esc, the close button or a click on the backdrop close it. Law firm view:
 * the three parties, the structure diagram, ownership and contracted services
 * labeled apart, the line we hold, and private access to the member
 * scenarios. Department view: the service arrangement, with no MSO.
 */
export function ModelDetailButton({ dark = true }: { dark?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        className={[
          "group inline-flex min-h-11 items-center gap-2 rounded-full border px-6 py-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5078DC]",
          dark ? "border-[rgba(138,166,238,0.55)] text-white hover:border-[#a9bff3]" : "border-line-strong text-fg hover:border-fg",
        ].join(" ")}
      >
        {modelDetail.open}
        <span aria-hidden="true" className="motion-safe:transition-transform motion-safe:group-hover:translate-x-1">
          →
        </span>
      </button>
      {open ? <ModelDetailDialog onClose={() => setOpen(false)} /> : null}
    </>
  );
}

function ModelDetailDialog({ onClose }: { onClose: () => void }) {
  const { audience } = useAudience();
  const firm = audience === "firm";
  const ref = useRef<HTMLDialogElement>(null);
  const access = modelDetail.access[audience];

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
    const root = document.documentElement;
    const prev = root.style.overflow;
    root.style.overflow = "hidden";
    return () => {
      root.style.overflow = prev;
    };
  }, []);

  return (
    <dialog
      ref={ref}
      data-tone="light"
      aria-labelledby="model-detail-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="text-fg m-auto h-[100dvh] max-h-none w-screen max-w-none overflow-hidden bg-white p-0 backdrop:bg-[rgba(5,8,20,0.72)] backdrop:backdrop-blur-sm min-[900px]:h-[min(92vh,1100px)] min-[900px]:w-[min(1100px,calc(100vw-64px))] min-[900px]:rounded-3xl"
    >
      <div className="flex h-full flex-col">
        <div className="border-line flex items-center justify-between gap-4 border-b bg-white px-5 py-3 md:px-8">
          <p className="font-mono-display text-fg-low truncate text-[11px] uppercase tracking-[0.16em]">The model</p>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            autoFocus
            className="text-fg flex h-10 w-10 items-center justify-center rounded-full hover:bg-[rgba(10,10,10,0.06)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5078DC]"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-8 md:px-10 md:py-10">
          <h2 id="model-detail-title" className="font-display text-fg text-[clamp(26px,2.6vw,36px)] font-medium tracking-[-0.02em]">
            {modelDetail.title[audience]}
          </h2>
          <p className="text-fg-mid mt-4 max-w-3xl text-[16px] leading-relaxed">{modelDetail.intro[audience]}</p>

          <div className="mt-8">
            <StructureDiagram tone="light" title={firm ? structure.diagramTitle : undefined} />
          </div>

          {firm ? (
            <ul className="mt-6 grid grid-cols-1 gap-3 md:grid-cols-2">
              {[modelDetail.labels.ownership, modelDetail.labels.services].map((l) => (
                <li key={l} className="text-fg rounded-xl border border-[rgba(80,120,220,0.35)] bg-[#edf1fb] p-4 text-[15px] leading-relaxed">
                  {l}
                </li>
              ))}
            </ul>
          ) : null}

          {firm ? (
            <p className="text-fg mt-6 max-w-3xl border-l-2 border-[#5078DC] py-1 pl-5 text-[16px] font-medium leading-relaxed">
              {LINE_WE_HOLD}
            </p>
          ) : null}

          <ul className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-3">
            {modelDetail.points[audience].map((p) => (
              <li key={p.title} className="border-line-strong rounded-2xl border p-5">
                <h3 className="text-fg text-[16px] font-semibold">{p.title}</h3>
                <p className="text-fg-mid mt-2 text-[15px] leading-relaxed">{p.body}</p>
              </li>
            ))}
          </ul>

          <div className="mt-8 flex flex-col gap-4 rounded-2xl bg-[#0a0a0a] p-6 text-white md:flex-row md:items-center md:justify-between md:p-8">
            <div className="max-w-2xl">
              <h3 className="font-display text-[22px] font-medium tracking-[-0.01em]">{access.title}</h3>
              <p className="mt-2 text-[15px] leading-relaxed text-[rgba(255,255,255,0.78)]">{access.body}</p>
            </div>
            <Link
              href={`${access.cta.href}&audience=${audience}`}
              className="group inline-flex min-h-11 shrink-0 items-center gap-2 self-start rounded-full bg-white px-6 py-3 text-sm font-medium text-[#0a0a0a] md:self-center"
            >
              {access.cta.label}
              <span aria-hidden="true" className="motion-safe:transition-transform motion-safe:group-hover:translate-x-1">
                →
              </span>
            </Link>
          </div>
        </div>
      </div>
    </dialog>
  );
}
