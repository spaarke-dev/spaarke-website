"use client";

import type { JourneyStage } from "@/lib/scenario/builder-journey";

/** "03", the stage number as the navigation shows it. */
export const stageNumber = (n: number) => String(n).padStart(2, "0");

/**
 * The Builder's compact named navigation (design addendum v02): the six
 * stages in a grid across the top of the working surface, two columns on
 * phones and three from small screens up. The current stage carries
 * aria-current; completed stages a check. Any stage opens by name.
 */
export function StageRail({
  stages,
  current,
  completed,
  onGo,
}: {
  stages: readonly JourneyStage[];
  current: number;
  completed: readonly number[];
  onGo: (stage: number) => void;
}) {
  return (
    <nav aria-label="Scenario Builder stages">
      <ol className="grid grid-cols-2 gap-1 sm:grid-cols-3">
        {stages.map((s) => {
          const here = s.number === current;
          const done = completed.includes(s.number);
          return (
            <li key={s.number} className="min-w-0">
              <button
                type="button"
                aria-current={here ? "step" : undefined}
                onClick={() => onGo(s.number)}
                className={`flex min-h-11 w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[14px] leading-snug focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:outline-none ${
                  here ? "bg-[#e6ecf9] font-semibold text-[#1f3f99]" : "text-fg-mid hover:bg-black/5 hover:text-black"
                }`}
              >
                <span className="font-mono-display shrink-0 text-[12px] tabular-nums">{stageNumber(s.number)}</span>
                <span className="min-w-0 flex-1">{s.title}</span>
                {done && !here && (
                  <span className="shrink-0 text-[#0f7a4a]">
                    <span aria-hidden="true">&#10003;</span>
                    <span className="sr-only">, completed</span>
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
