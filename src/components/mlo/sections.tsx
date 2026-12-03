"use client";

/**
 * Managed Legal Operations blocks shared by the home page and /services
 * (2026-12-03). Each renders the inside of a band; the page supplies the
 * band (its own background and spacing). Copy: src/content/mlo.
 */

import Link from "next/link";
import type { ReactNode } from "react";
import { Eyebrow } from "@/components/primitives";
import { Flip, useAudience } from "@/components/services/audience";
import { different, mloModel, mloNetwork, solves, trust, whyCare, type Point } from "@/content/mlo";

const SKY = "#a9bff3";

function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(" ");
}

export function Cite({ children, dark, className }: { children: ReactNode; dark?: boolean; className?: string }) {
  return (
    <p
      className={cx(
        "font-mono-display text-[11px] tracking-wide",
        dark ? "text-[rgba(255,255,255,0.6)]" : "text-fg-low",
        className,
      )}
    >
      {children}
    </p>
  );
}

function card(dark?: boolean) {
  return dark ? "border-line-strong rounded-2xl border bg-[rgba(255,255,255,0.03)]" : "border-line-strong rounded-2xl border bg-white";
}

function Check({ color }: { color: string }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="mt-[3px] shrink-0">
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Why you should care: four pressure cards and the closing line       */
/* ------------------------------------------------------------------ */

export function PressureCards({ dark }: { dark?: boolean }) {
  const { audience } = useAudience();
  return (
    <>
      <Flip as="ol" className="mt-12 grid grid-cols-1 gap-5 md:grid-cols-2">
        {whyCare.pressures[audience].map((p, i) => (
          <li key={p.title} className={cx(card(dark), "flex flex-col gap-3 p-6 sm:p-7")}>
            <span className={cx("font-mono-display text-xs", dark ? "text-[#a9bff3]" : "text-[#3d63c4]")}>
              {String(i + 1).padStart(2, "0")}
            </span>
            <h3 className="font-display text-fg text-[21px] font-medium leading-snug tracking-[-0.01em]">{p.title}</h3>
            <p className="text-fg text-[16px] leading-relaxed">{p.line}</p>
            <p className="text-fg-mid border-line mt-auto border-t pt-3 text-[15px] leading-relaxed">{p.proof}</p>
            <Cite dark={dark}>{p.source}</Cite>
          </li>
        ))}
      </Flip>
      <Flip as="p" className="text-fg mt-10 max-w-3xl text-lg leading-relaxed">
        {whyCare.close[audience]}
      </Flip>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* How Spaarke solves it: one row per pressure, three columns           */
/* ------------------------------------------------------------------ */

export function SolvesTable({ dark }: { dark?: boolean }) {
  const { audience } = useAudience();
  const head = "font-mono-display text-fg-mid text-[11px] uppercase tracking-[0.16em]";
  const accent = dark ? "text-[#a9bff3]" : "text-[#3d63c4]";
  const cols = "lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.4fr)_minmax(0,1fr)]";
  return (
    <div className="mt-12" role="table" aria-label="How Spaarke solves each pressure">
      <div role="row" className={cx("hidden gap-6 pb-3 lg:grid", cols)}>
        <span role="columnheader" className={head}>{solves.columns.pressure}</span>
        <span role="columnheader" className={head}>{solves.columns.how}</span>
        <span role="columnheader" className={cx(head, accent)}>{solves.columns.get}</span>
      </div>
      <Flip>
        {solves.rows[audience].map((r) => (
          <div key={r.pressure} role="row" className={cx("border-line-strong grid grid-cols-1 gap-3 border-t py-6 lg:gap-6", cols)}>
            <div role="rowheader" className="font-display text-fg text-[19px] font-medium leading-snug tracking-[-0.01em]">
              {r.pressure}
            </div>
            <div role="cell">
              <span className={cx(head, "mb-1 block lg:hidden")}>{solves.columns.how}</span>
              <p className="text-fg-mid text-[15px] leading-relaxed">{r.how}</p>
            </div>
            <div
              role="cell"
              className={cx(
                "rounded-xl p-4",
                dark ? "border border-[rgba(138,166,238,0.45)] bg-[rgba(80,120,220,0.12)]" : "border border-[rgba(80,120,220,0.35)] bg-[#edf1fb]",
              )}
            >
              <span className={cx(head, accent, "mb-1 block lg:hidden")}>{solves.columns.get}</span>
              <p className="text-fg text-[15px] font-medium leading-relaxed">{r.get}</p>
            </div>
          </div>
        ))}
      </Flip>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* The model (Part 4): steps, stays/runs, the line, data and knowledge  */
/* ------------------------------------------------------------------ */

/**
 * Dark band. `diagram` is the structure diagram. Home: shown with "One
 * operator, many firms" in the law firm view only, after the data block.
 * /services (`placement="services"`): shown in both views (the department
 * diagram has two columns and no entity box), between the line we hold and
 * the data block.
 */
export function ModelBody({ diagram, placement = "home" }: { diagram?: ReactNode; placement?: "home" | "services" }) {
  const { audience } = useAudience();
  const firm = audience === "firm";
  const table = mloModel.table[audience];
  return (
    <Flip>
      <div className="mt-12 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-12">
        <div>
          <Eyebrow>{mloModel.stepsTitle}</Eyebrow>
          <ol className="mt-5 flex flex-col gap-5">
            {mloModel.steps[audience].map((s, i) => (
              <li key={s} className="flex gap-4">
                <span
                  aria-hidden="true"
                  className="font-mono-display flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[rgba(138,166,238,0.55)] text-xs text-[#a9bff3]"
                >
                  {i + 1}
                </span>
                <p className="text-fg pt-1 text-[16px] leading-relaxed">{s}</p>
              </li>
            ))}
          </ol>
        </div>

        <div className="border-line-strong overflow-hidden rounded-2xl border" role="table" aria-label={`${table.stays} and ${table.runs}`}>
          <div role="row" className="grid grid-cols-2">
            <span role="columnheader" className="font-mono-display text-fg-mid p-4 text-[11px] uppercase tracking-[0.14em] sm:px-6">
              {table.stays}
            </span>
            <span
              role="columnheader"
              className="font-mono-display bg-[rgba(80,120,220,0.14)] p-4 text-[11px] uppercase tracking-[0.14em] text-[#a9bff3] sm:px-6"
            >
              {table.runs}
            </span>
          </div>
          {table.rows.map(([stay, run]) => (
            <div key={stay} role="row" className="border-line-strong grid grid-cols-2 border-t">
              <span role="cell" className="text-fg flex gap-2 p-4 text-[14px] leading-snug sm:px-6 sm:text-[15px]">
                <Check color="rgba(255,255,255,0.7)" />
                {stay}
              </span>
              <span role="cell" className="text-fg flex gap-2 bg-[rgba(80,120,220,0.08)] p-4 text-[14px] leading-snug sm:px-6 sm:text-[15px]">
                <Check color={SKY} />
                {run}
              </span>
            </div>
          ))}
        </div>
      </div>

      {firm ? (
        <div className="mt-8 max-w-3xl border-l-2 border-[#5078DC] py-1 pl-5">
          <p className="font-mono-display text-[11px] uppercase tracking-[0.16em] text-[#a9bff3]">{mloModel.lineTitle}</p>
          <p className="mt-2 text-[16px] leading-relaxed text-[rgba(255,255,255,0.86)]">{mloModel.line}</p>
        </div>
      ) : null}

      {placement === "services" && diagram ? <div className="mt-12">{diagram}</div> : null}

      <div className="mt-10">
        <div className={cx(card(true), "p-6 sm:p-7")}>
          <h3 className="font-display text-fg text-[21px] font-medium tracking-[-0.01em]">{mloModel.dataTitle}</h3>
          <ul className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
            {mloModel.data[audience].map((d) => (
              <li key={d} className="text-fg-mid flex gap-2.5 text-[15px] leading-relaxed">
                <Check color={SKY} />
                {d}
              </li>
            ))}
          </ul>
        </div>
      </div>

      {placement === "home" && firm && diagram ? (
        <div className="mt-12">
          <h3 className="font-display text-fg text-[clamp(22px,2vw,28px)] font-medium tracking-[-0.01em]">{mloModel.operator.title}</h3>
          <p className="text-fg-mid mt-3 max-w-3xl text-[16px] leading-relaxed">{mloModel.operator.body}</p>
          <div className="mt-8">{diagram}</div>
        </div>
      ) : null}
    </Flip>
  );
}

/* ------------------------------------------------------------------ */
/* How we're different and Why trust: four points each                 */
/* ------------------------------------------------------------------ */

function PointGrid({ items, dark }: { items: Point[]; dark?: boolean }) {
  return (
    <Flip as="ul" className="mt-12 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-4">
      {items.map((p) => (
        <li key={p.title} className={cx(card(dark), "flex flex-col gap-3 p-6")}>
          <h3 className="font-display text-fg text-[20px] font-medium leading-snug tracking-[-0.01em]">{p.title}</h3>
          <p className="text-fg-mid text-[15px] leading-relaxed">{p.body}</p>
          {p.href ? (
            <Link
              href={p.href}
              className={cx(
                "group mt-auto inline-flex min-h-11 items-center gap-2 text-[15px] font-medium hover:underline",
                dark ? "text-[#a9bff3]" : "text-[#3d63c4]",
              )}
            >
              {p.linkLabel}
              <span aria-hidden="true" className="motion-safe:transition-transform motion-safe:group-hover:translate-x-1">
                →
              </span>
            </Link>
          ) : null}
        </li>
      ))}
    </Flip>
  );
}

export function DifferentPoints({ dark }: { dark?: boolean }) {
  const { audience } = useAudience();
  return <PointGrid items={different.items[audience]} dark={dark} />;
}

export function TrustPoints({ dark }: { dark?: boolean }) {
  const { audience } = useAudience();
  return <PointGrid items={trust.items[audience]} dark={dark} />;
}

/* ------------------------------------------------------------------ */
/* Network intro (Part 8)                                              */
/* ------------------------------------------------------------------ */

/** The network body, plus the firm-only equity line. */
export function NetworkIntro({ dark }: { dark?: boolean }) {
  const { audience } = useAudience();
  return (
    // A span: SectionHead renders the intro inside a <p>.
    <Flip as="span" className="block">
      <span className="block">{mloNetwork.body}</span>
      {audience === "firm" ? (
        <span className={cx("mt-4 block", dark ? "text-[rgba(255,255,255,0.86)]" : "text-fg")}>{mloNetwork.equity}</span>
      ) : null}
    </Flip>
  );
}
