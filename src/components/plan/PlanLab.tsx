"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { calculatePlan } from "@/lib/plan/engine";
import type { PlanView } from "@/lib/plan/overview";
import type { PlanInputs, PlanScenario, PlanStatus, Seed } from "@/lib/plan/types";
import { Badge } from "@/components/admin/Badge";
import { ArrowLeft20Regular } from "@/components/admin/icons";
import { ErrorAlert, pill, pillOff, pillOn } from "@/components/scenario/chrome";
import { BlockHeadingLevel } from "@/components/scenario/parts";
import { Overview } from "./Overview";
import { AssumptionsView, type AssumptionsContext } from "./assumptions/AssumptionsView";
import { OperatingView } from "./operating/OperatingView";
import { StatementsView } from "./statements/StatementsView";
import { FundingView } from "./funding/FundingView";
import { CompareView } from "./compare/CompareView";
import { ExportPanel } from "./reports/ExportPanel";
import { ReviewView } from "./review/ReviewView";

/**
 * The Business Planning Lab (BP-01 FR-61, U1): header, scenario, view tabs
 * and the views. The saved inputs show the server's result; a changed input
 * or another scenario recalculates in the browser on the same engine, and is
 * marked as a preview until saved.
 */

export type LabRecord = {
  planId: string;
  name: string;
  version: number;
  parentVersion: number | null;
  latestVersion: number;
  status: PlanStatus;
  locked: boolean;
  seedKind: Seed["kind"];
  scenarios: PlanScenario[];
  updatedAt: string;
};

const VIEWS = [
  { id: "overview", title: "Overview" },
  { id: "assumptions", title: "Assumptions" },
  { id: "operating", title: "Operating plan" },
  { id: "statements", title: "Financial statements" },
  { id: "funding", title: "Funding" },
  { id: "review", title: "Review & reports" },
] as const;
type ViewId = (typeof VIEWS)[number]["id"];

const STATUS: Record<PlanStatus, string> = { draft: "Draft", "under-review": "Under review", approved: "Approved", superseded: "Superseded" };

export function PlanLab({
  record,
  inputs: saved,
  serverView,
  failure,
  headEtag,
  parentInputs,
  originInputs,
  referenceHref,
  viewer = false,
  versionLabel,
}: {
  /**
   * Read-only, for Business Plan access in the investor workspace (2026-12-12):
   * no editing, saving, review, compare or exports; the plan's views only.
   */
  viewer?: boolean;
  /** "Engine v05.02 | Model v05.01": what the plan runs on and starts from. */
  versionLabel?: string;
  record: LabRecord;
  inputs: PlanInputs;
  serverView: PlanView | null;
  failure: string | null;
  headEtag: string;
  /** The parent version's inputs; null for version 1. */
  parentInputs: PlanInputs | null;
  /** Version 1's inputs, as seeded. */
  originInputs: PlanInputs;
  referenceHref: string | null;
}) {
  const router = useRouter();
  const base = record.scenarios.find((s) => s.kind === "base") ?? record.scenarios[0];
  const [inputs, setInputs] = useState(saved);
  const dirty = JSON.stringify(inputs) !== JSON.stringify(saved);
  const [scenarioId, setScenarioId] = useState(base?.id ?? "base");
  const [view, setView] = useState<ViewId>("overview");
  const [panel, setPanel] = useState<"compare" | "export" | null>(null);
  const comparing = panel === "compare";
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  // A save refused because another version was saved meanwhile: compare with it, or keep these changes as a new plan.
  const [conflict, setConflict] = useState<number | null>(null);
  const [cloning, setCloning] = useState(false);
  const scenario = record.scenarios.find((s) => s.id === scenarioId);
  const isServer = !dirty && scenarioId === base?.id && serverView !== null;

  const computed = useMemo((): { view: PlanView | null; error: string | null } => {
    if (isServer) return { view: serverView, error: null };
    try {
      const { schedules: _s, ...rest } = calculatePlan(inputs, scenario?.kind === "base" ? undefined : scenario, "preview"); // eslint-disable-line @typescript-eslint/no-unused-vars
      return { view: rest, error: null };
    } catch (err) {
      return { view: null, error: (err as Error).message };
    }
  }, [isServer, serverView, inputs, scenario]);

  // Leaving with unsaved changes asks first.
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  // Every view edits through here; undoing an edit by hand clears the unsaved state.
  const edit = (next: PlanInputs) => setInputs(next);

  async function save() {
    setSaving(true);
    setSaveError(null);
    setConflict(null);
    try {
      const res = await fetch(`/api/admin/plan/${record.planId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", "If-Match": headEtag },
        body: JSON.stringify({ baseVersion: record.version, inputs, scenarios: record.scenarios }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string; code?: string; latestVersion?: number };
      if (!res.ok) {
        if (data.code === "CONFLICT" && typeof data.latestVersion === "number") setConflict(data.latestVersion);
        else setSaveError(data.error ?? `Saving failed (${res.status})`);
        return;
      }
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  // Keeps the unsaved changes as a new plan, cloned from the version they were made on.
  async function saveAsNewPlan() {
    setCloning(true);
    setSaveError(null);
    try {
      const made = await fetch("/api/admin/plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: `${record.name.slice(0, 67)} (my changes)`, source: { kind: "plan", planId: record.planId, version: record.version } }),
      });
      const created = (await made.json().catch(() => ({}))) as { record?: { planId: string; version: number }; headEtag?: string; error?: string };
      if (!made.ok || !created.record || !created.headEtag) throw new Error(created.error ?? `The new plan could not be made (${made.status})`);
      const saved = await fetch(`/api/admin/plan/${created.record.planId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", "If-Match": created.headEtag },
        body: JSON.stringify({ baseVersion: created.record.version, inputs, scenarios: record.scenarios }),
      });
      if (!saved.ok) throw new Error(`The new plan was made, but your changes could not be saved to it (${saved.status})`);
      setConflict(null);
      router.push(`/admin/plan/${created.record.planId}`);
    } catch (err) {
      setSaveError((err as Error).message);
    } finally {
      setCloning(false);
    }
  }

  const editContext: AssumptionsContext = {
    saved,
    parent: record.parentVersion !== null && parentInputs ? { version: record.parentVersion, inputs: parentInputs } : null,
    origin: originInputs,
    seedKind: record.seedKind,
    version: record.version,
    readOnly: record.locked || viewer,
    referenceHref,
  };

  const leave = (e: React.MouseEvent) => {
    if (dirty && !window.confirm("Leave without saving your changes?")) e.preventDefault();
  };

  const action = `${pill} ${pillOff} min-h-9 px-3.5 text-[13px]`;
  return (
    <article className="space-y-6">
      <header className="space-y-4">
        {viewer ? null : (
          <Link href="/admin/plan" onClick={leave} className="inline-flex items-center gap-1 text-sm text-fg-mid hover:underline">
            <ArrowLeft20Regular aria-hidden /> All plans
          </Link>
        )}
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <h1 className="break-words text-2xl font-semibold">{record.name}</h1>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-fg-mid">
              <Badge>
                Version {record.version}
                {record.latestVersion !== record.version ? ` of ${record.latestVersion}` : ""}
              </Badge>
              {record.locked ? <Badge>Locked reference</Badge> : <Badge tone={record.status === "approved" ? "blue" : record.status === "under-review" ? "amber" : "neutral"}>{STATUS[record.status]}</Badge>}
              {dirty ? <Badge tone="amber">Unsaved changes</Badge> : null}
              <span>USD thousands, monthly, 60 months</span>
            </div>
            {versionLabel ? <p className="mt-1 text-xs text-fg-mid">{versionLabel}</p> : null}
          </div>
          {viewer ? null : (
          <div className="flex flex-wrap gap-2">
            <button type="button" className={action} aria-pressed={comparing} onClick={() => setPanel((p) => (p === "compare" ? null : "compare"))}>
              Compare
            </button>
            <button type="button" className={action} disabled={!dirty || saving || record.locked} onClick={save} title={record.locked ? "The reference is locked. Start a plan from it to edit." : undefined}>
              {saving ? "Saving…" : "Save draft"}
            </button>
            <button
              type="button"
              className={action}
              disabled={record.locked}
              title={record.locked ? "The locked reference is never submitted or approved." : undefined}
              onClick={() => {
                setPanel(null);
                setView("review");
              }}
            >
              {record.status === "draft" ? "Submit for review" : "Review"}
            </button>
            <button type="button" className={action} aria-pressed={panel === "export"} onClick={() => setPanel((p) => (p === "export" ? null : "export"))}>
              Export
            </button>
          </div>
          )}
        </div>
        {conflict !== null ? (
          <ErrorAlert message={`Version ${conflict} was saved while you were editing, so your save was refused`} hint="Nothing was overwritten, and your changes are still here.">
            <div className="mt-2 flex flex-wrap gap-2">
              <button type="button" className={action} onClick={() => setPanel("compare")}>
                Compare with version {conflict}
              </button>
              <button type="button" className={action} disabled={cloning} onClick={saveAsNewPlan}>
                {cloning ? "Saving…" : "Save my changes as a new plan"}
              </button>
            </div>
          </ErrorAlert>
        ) : null}
        {saveError ? <ErrorAlert message={saveError} hint="Nothing was overwritten." /> : null}
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-sm">
            <span className="text-fg-mid">Scenario</span>
            <select className="rounded-md border border-line-strong bg-surface px-2 py-1.5 text-sm" value={scenarioId} onChange={(e) => setScenarioId(e.target.value)}>
              {record.scenarios.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>
          <span className="text-sm text-fg-mid" aria-live="polite">
            {isServer ? "Saved result" : "Preview, calculated in your browser"}
          </span>
        </div>
        <nav aria-label="Plan views" className="-mx-1 overflow-x-auto px-1">
          <div role="tablist" className="flex min-w-max gap-2 pb-1">
            {VIEWS.filter((v) => !viewer || v.id !== "review").map((v) => (
              <button
                key={v.id}
                type="button"
                role="tab"
                id={`tab-${v.id}`}
                aria-selected={!panel && view === v.id}
                aria-controls={`panel-${v.id}`}
                className={`${pill} ${!panel && view === v.id ? pillOn : pillOff}`}
                onClick={() => {
                  setPanel(null);
                  setView(v.id);
                }}
              >
                {v.title}
              </button>
            ))}
          </div>
        </nav>
      </header>

      {panel === "export" ? (
        <section aria-label="Exports" className="min-w-0">
          <ExportPanel planId={record.planId} version={record.version} scenarioId={scenario && scenario.kind !== "base" ? scenario.id : null} dirty={dirty} onClose={() => setPanel(null)} />
        </section>
      ) : comparing ? (
        <section aria-label="Compare" className="min-w-0">
          <h2 className="sr-only">Compare</h2>
          <CompareView
            key={conflict ?? "none"}
            planId={record.planId}
            parentVersion={record.parentVersion}
            scenarios={record.scenarios}
            scenario={scenario?.kind === "base" ? undefined : scenario}
            inputs={inputs}
            hasReference={referenceHref !== null}
            latestVersion={conflict}
            dirty={dirty}
            onClose={() => setPanel(null)}
          />
        </section>
      ) : (
      <section role="tabpanel" id={`panel-${view}`} aria-labelledby={`tab-${view}`} className="min-w-0">
        <BlockHeadingLevel.Provider value={3}>
        {view !== "review" ? <h2 className="sr-only">{VIEWS.find((v) => v.id === view)!.title}</h2> : null}
        {view === "assumptions" ? (
          <AssumptionsView inputs={inputs} onChange={edit} context={editContext} />
        ) : view === "funding" ? (
          <FundingView inputs={inputs} result={failure && isServer ? null : computed.view} error={failure && isServer ? failure : computed.error} scenario={scenario?.kind === "base" ? undefined : scenario} context={editContext} onChange={edit} />
        ) : view === "review" ? (
          <ReviewView planId={record.planId} version={record.version} dirty={dirty} scenarioId={scenario && scenario.kind !== "base" ? scenario.id : null} />
        ) : view === "operating" ? (
          <OperatingView inputs={inputs} scenario={scenario?.kind === "base" ? undefined : scenario} context={editContext} onChange={edit} />
        ) : failure && isServer ? (
          <ErrorAlert message={failure} hint="Open the Assumptions view to correct them." />
        ) : computed.error || !computed.view ? (
          <ErrorAlert message="This scenario cannot be calculated" hint={computed.error ?? "Check its inputs."} />
        ) : view === "overview" ? (
          <Overview inputs={inputs} result={computed.view} />
        ) : view === "statements" ? (
          <StatementsView inputs={inputs} result={computed.view} scenario={scenario?.kind === "base" ? undefined : scenario} />
        ) : (
          <p className="rounded-lg border border-dashed border-line-strong px-4 py-8 text-center text-sm text-fg-mid">
            {VIEWS.find((v) => v.id === view)!.title} arrives in a later release.
          </p>
        )}
        </BlockHeadingLevel.Provider>
      </section>
      )}
    </article>
  );
}
