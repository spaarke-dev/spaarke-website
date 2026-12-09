"use client";

import Image from "next/image";
import { useId, useState } from "react";
import { Shell } from "@/components/primitives";
import { useAudience } from "@/components/services/audience";
import { moduleLinks, problemGroups, taskWalkthrough } from "@/content/platform/r2";

/**
 * Platform modules lead (revision brief, page 12): one task end to end as
 * tabs (classify, validate, review, update), each with its product screen,
 * then the modules grouped by the problem a visitor brings. The screens are
 * the product with demonstration data, and say so.
 */
export function TaskProof() {
  const [active, setActive] = useState(0);
  const base = useId();
  const steps = taskWalkthrough.steps;
  const step = steps[active];

  const onKey = (e: React.KeyboardEvent, i: number) => {
    const next = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : null;
    if (next == null) return;
    e.preventDefault();
    const n = (next + steps.length) % steps.length;
    setActive(n);
    document.getElementById(`${base}-tab-${n}`)?.focus();
  };

  return (
    <Shell>
      <div className="mt-12 px-2 md:px-6">
        <h3 className="font-display text-fg text-[clamp(22px,2vw,28px)] font-medium tracking-[-0.01em]">{taskWalkthrough.title}</h3>
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.6fr)] lg:gap-10">
          <div role="tablist" aria-label={taskWalkthrough.title} aria-orientation="vertical" className="flex flex-col gap-2">
            {steps.map((s, i) => {
              const on = i === active;
              return (
                <button
                  key={s.n}
                  id={`${base}-tab-${i}`}
                  type="button"
                  role="tab"
                  aria-selected={on}
                  aria-controls={`${base}-panel`}
                  tabIndex={on ? 0 : -1}
                  onClick={() => setActive(i)}
                  onKeyDown={(e) => onKey(e, i)}
                  className={[
                    "flex flex-col gap-1 rounded-2xl border p-4 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5078DC]",
                    on ? "border-[rgba(80,120,220,0.5)] bg-white shadow-sm" : "border-transparent hover:bg-[rgba(10,10,10,0.04)]",
                  ].join(" ")}
                >
                  <span className="font-mono-display text-xs text-[#3d63c4]">{s.n}</span>
                  <span className="text-fg text-[17px] font-medium">{s.title}</span>
                  {on ? <span className="text-fg-mid text-[15px] leading-relaxed">{s.body}</span> : null}
                </button>
              );
            })}
          </div>
          <figure id={`${base}-panel`} role="tabpanel" aria-labelledby={`${base}-tab-${active}`} className="rounded-2xl border border-[rgba(10,10,10,0.1)] bg-white p-3 shadow-sm">
            <Image
              key={step.n}
              src={step.image}
              alt={step.alt}
              sizes="(min-width: 1024px) 760px, 100vw"
              className="h-auto w-full rounded-xl motion-safe:animate-[services-fade_250ms_ease-out]"
            />
            <figcaption className="font-mono-display text-fg-low mt-3 px-1 text-[11px] tracking-wide">{taskWalkthrough.label}</figcaption>
          </figure>
        </div>
      </div>
    </Shell>
  );
}

export function ProblemGroups() {
  const { audience } = useAudience();
  const names = Object.fromEntries(moduleLinks[audience].map((m) => [m.id, m.name]));
  return (
    <Shell>
      <div className="mt-16 px-2 pb-4 md:px-6">
        <h3 className="font-display text-fg text-[clamp(22px,2vw,28px)] font-medium tracking-[-0.01em]">{problemGroups.title}</h3>
        <ul className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {problemGroups.groups.map((g) => (
            <li key={g.problem} className="border-line-strong rounded-2xl border bg-white p-5">
              <p className="font-mono-display text-[11px] uppercase tracking-[0.16em] text-[#3d63c4]">{g.problem}</p>
              <ul className="mt-3 flex flex-col gap-1">
                {g.modules
                  .filter((id) => names[id])
                  .map((id) => (
                    <li key={id}>
                      <a href={`#${id}`} className="group text-fg inline-flex min-h-11 items-center gap-2 text-[15px] font-medium hover:text-[#3d63c4] hover:underline">
                        {names[id]}
                        <span aria-hidden="true" className="motion-safe:transition-transform motion-safe:group-hover:translate-y-0.5">
                          ↓
                        </span>
                      </a>
                    </li>
                  ))}
              </ul>
            </li>
          ))}
        </ul>
      </div>
    </Shell>
  );
}
