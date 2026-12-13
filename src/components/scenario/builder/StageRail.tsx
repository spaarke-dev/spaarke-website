"use client";

import type { BuilderStage } from "@/lib/scenario/builder";

/** "03", the stage number as the rail and the stage header show it. */
export const stageNumber = (n: number) => String(n).padStart(2, "0");

/**
 * The Scenario Builder's named stage rail (BP-03 task 111): on wide screens a
 * list of the seven stages, the current one marked with aria-current and the
 * visited and completed ones marked; on narrow screens a "Stage 3 of 7"
 * select over the same stages. Any stage can be opened by name.
 */
export function StageRail({
  uid,
  stages,
  current,
  visited,
  completed,
  onGo,
}: {
  uid: string;
  stages: readonly BuilderStage[];
  current: number;
  visited: readonly number[];
  completed: readonly number[];
  onGo: (stage: number) => void;
}) {
  return (
    <>
      <div className="lg:hidden">
        <label htmlFor={`${uid}-stage-select`} className="text-fg-mid block text-[13px] font-medium">
          Stage {current} of {stages.length}
        </label>
        <select
          id={`${uid}-stage-select`}
          value={current}
          onChange={(e) => onGo(Number(e.currentTarget.value))}
          className="border-line-strong mt-1 min-h-11 w-full rounded-xl border bg-white px-3 text-[15px] focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:ring-offset-2 focus-visible:outline-none"
        >
          {stages.map((s) => (
            <option key={s.number} value={s.number}>
              {stageNumber(s.number)} {s.title}
              {completed.includes(s.number) ? " (done)" : ""}
            </option>
          ))}
        </select>
      </div>
      <nav aria-label="Scenario Builder stages" className="hidden lg:block">
        <p className="font-mono-display text-fg-mid text-[11px] tracking-[0.08em] uppercase">Scenario Builder</p>
        <ol className="mt-3 space-y-1">
          {stages.map((s) => {
            const here = s.number === current;
            const done = completed.includes(s.number);
            const seen = visited.includes(s.number);
            return (
              <li key={s.number}>
                <button
                  type="button"
                  aria-current={here ? "step" : undefined}
                  onClick={() => onGo(s.number)}
                  className={`flex min-h-11 w-full items-start gap-2.5 rounded-xl px-2.5 py-2 text-left text-[14px] leading-snug focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:outline-none ${
                    here ? "bg-[#3d63c4]/10 font-semibold text-[#1f3f99]" : "hover:bg-black/5"
                  }`}
                >
                  <span className={`font-mono-display shrink-0 text-[12px] tabular-nums ${here ? "text-[#3d63c4]" : "text-fg-mid"}`}>{stageNumber(s.number)}</span>
                  <span className="min-w-0 flex-1">{s.title}</span>
                  {done ? (
                    <span className="shrink-0 text-[#0f7a4a]">
                      <span aria-hidden="true">&#10003;</span>
                      <span className="sr-only">, completed</span>
                    </span>
                  ) : seen && !here ? (
                    <span className="shrink-0">
                      <span aria-hidden="true" className="mt-1.5 inline-block size-1.5 rounded-full bg-[#9aa6c4]" />
                      <span className="sr-only">, visited</span>
                    </span>
                  ) : null}
                </button>
              </li>
            );
          })}
        </ol>
      </nav>
    </>
  );
}
