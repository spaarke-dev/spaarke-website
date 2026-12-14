import type { BuilderWarning } from "@/lib/scenario/builder";

/**
 * Execution conditions (design addendum v02, Feasibility): the material
 * warnings for the active method in one box, in business terms. They never
 * block: the scenario still calculates, but it is an achievable operating
 * plan only when these conditions are met. The detail behind each is in the
 * Financial Analysis.
 */
export function Conditions({ warnings, id }: { warnings: BuilderWarning[]; id: string }) {
  if (!warnings.length) return null;
  const risk = warnings.some((w) => w.severity === "risk");
  return (
    <section
      aria-labelledby={id}
      data-conditions={warnings.length}
      className={`rounded-2xl border px-4 py-3 ${risk ? "border-[#8b2525]/35 bg-[#fdf3f3]" : "border-[#e8c98f] bg-[#fbf3e4]"}`}
    >
      <h3 id={id} className={`text-[15px] font-semibold ${risk ? "text-[#8b2525]" : "text-[#7a4a06]"}`}>
        Execution conditions
      </h3>
      <p className="text-fg mt-0.5 text-[13px] leading-relaxed">The figures calculate, but this is an achievable operating plan only if these conditions are met.</p>
      <ul className="mt-2 grid gap-2">
        {warnings.map((w) => (
          <li key={w.id} data-warning={w.id} data-severity={w.severity} className="text-[14px] leading-snug">
            <span className="font-semibold text-[#3d2a06]">
              <span className="sr-only">{w.severity === "risk" ? "Risk: " : "Warning: "}</span>
              {w.title}.
            </span>{" "}
            <span className="text-fg">{w.message}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
