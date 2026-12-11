"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { useAdminRequest } from "@/components/admin/useAdminRequest";

type Choice = "assumption-set" | "commercial-set" | "reference" | "plan";

/**
 * Starts a plan from the approved assumptions, the approved commercial v2
 * assumptions (commercial mode, BP-02 task 085), the locked reference or
 * another plan (FR-51).
 */
export function NewPlanForm({
  programs,
  plans,
  hasReference,
}: {
  programs: { slug: string; name: string; commercial: boolean }[];
  plans: { planId: string; name: string; latestVersion: number }[];
  hasReference: boolean;
}) {
  const router = useRouter();
  const { send, busy, error } = useAdminRequest();
  const id = useId();
  const [name, setName] = useState("");
  const [kind, setKind] = useState<Choice>(programs.length ? "assumption-set" : hasReference ? "reference" : "plan");
  const [program, setProgram] = useState(programs[0]?.slug ?? "");
  const commercialPrograms = programs.filter((p) => p.commercial);
  const [commercialProgram, setCommercialProgram] = useState(commercialPrograms[0]?.slug ?? "");
  const [planId, setPlanId] = useState(plans[0]?.planId ?? "");
  const [notes, setNotes] = useState<string[]>([]);

  const source =
    kind === "assumption-set"
      ? { kind, program }
      : kind === "commercial-set"
        ? { kind: "assumption-set", program: commercialProgram, engine: "investor-v5" }
        : kind === "reference"
          ? { kind }
          : { kind, planId };
  const ready =
    name.trim().length > 0 && (kind === "assumption-set" ? Boolean(program) : kind === "commercial-set" ? Boolean(commercialProgram) : kind === "plan" ? Boolean(planId) : hasReference);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const data = await send<{ record: { planId: string }; warnings: { message: string }[] }>("/api/admin/plan", "POST", { name: name.trim(), source }, { refresh: false });
    if (!data) return;
    setNotes(data.warnings.map((w) => w.message));
    router.push(`/admin/plan/${data.record.planId}`);
  }

  const field = "mt-1 block w-full rounded-md border border-line-strong bg-surface px-3 py-2 text-sm";
  return (
    <form onSubmit={submit} className="max-w-xl space-y-4 rounded-lg border border-line p-4">
      <label className="block text-sm font-medium" htmlFor={`${id}-name`}>
        Name
        <input id={`${id}-name`} className={field} value={name} maxLength={120} onChange={(e) => setName(e.target.value)} placeholder="e.g. Management plan 2027" required />
      </label>
      <fieldset>
        <legend className="text-sm font-medium">Start from</legend>
        <div className="mt-2 space-y-2 text-sm">
          <label className="flex items-start gap-2">
            <input type="radio" name={`${id}-kind`} checked={kind === "assumption-set"} disabled={!programs.length} onChange={() => setKind("assumption-set")} />
            <span>
              The approved assumptions (the Scenario Lab and the deck)
              {kind === "assumption-set" && programs.length > 1 ? (
                <select aria-label="Program" className={field} value={program} onChange={(e) => setProgram(e.target.value)}>
                  {programs.map((p) => (
                    <option key={p.slug} value={p.slug}>
                      {p.name}
                    </option>
                  ))}
                </select>
              ) : null}
              {!programs.length ? <span className="block text-fg-mid">No raise campaign is visible to you.</span> : null}
            </span>
          </label>
          <label className="flex items-start gap-2">
            <input type="radio" name={`${id}-kind`} checked={kind === "commercial-set"} disabled={!commercialPrograms.length} onChange={() => setKind("commercial-set")} />
            <span>
              The approved commercial v2 assumptions (fee bridge, cost lines and billing terms)
              {kind === "commercial-set" && commercialPrograms.length > 1 ? (
                <select aria-label="Program for the commercial plan" className={field} value={commercialProgram} onChange={(e) => setCommercialProgram(e.target.value)}>
                  {commercialPrograms.map((p) => (
                    <option key={p.slug} value={p.slug}>
                      {p.name}
                    </option>
                  ))}
                </select>
              ) : null}
              {!commercialPrograms.length ? <span className="block text-fg-mid">Available once a commercial v2 set is approved.</span> : null}
            </span>
          </label>
          <label className="flex items-start gap-2">
            <input type="radio" name={`${id}-kind`} checked={kind === "reference"} disabled={!hasReference} onChange={() => setKind("reference")} />
            <span>
              The historical reference (v06, locked)
              {!hasReference ? <span className="block text-fg-mid">Not uploaded yet.</span> : null}
            </span>
          </label>
          <label className="flex items-start gap-2">
            <input type="radio" name={`${id}-kind`} checked={kind === "plan"} disabled={!plans.length} onChange={() => setKind("plan")} />
            <span>
              A copy of another plan
              {kind === "plan" && plans.length ? (
                <select aria-label="Plan to copy" className={field} value={planId} onChange={(e) => setPlanId(e.target.value)}>
                  {plans.map((p) => (
                    <option key={p.planId} value={p.planId}>
                      {p.name} (v{p.latestVersion})
                    </option>
                  ))}
                </select>
              ) : null}
            </span>
          </label>
        </div>
      </fieldset>
      {error ? (
        <p role="alert" className="text-sm text-[#8b2525]">
          {error}
        </p>
      ) : null}
      {notes.length ? (
        <ul className="list-disc pl-5 text-sm text-fg-mid">
          {notes.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      ) : null}
      <button type="submit" disabled={!ready || busy} className="rounded-full bg-black px-4 py-2 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-50">
        {busy ? "Creating…" : "Create plan"}
      </button>
    </form>
  );
}
