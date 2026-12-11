"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useState } from "react";
import type { ChecklistItem, ChecklistState } from "@/lib/plan/approval";
import type { ReviewState } from "@/lib/plan/review";
import { Badge } from "@/components/admin/Badge";
import { ErrorAlert, pill, pillAccent, pillOff } from "@/components/scenario/chrome";
import { card } from "@/components/scenario/parts";
import { ExportPanel } from "../reports/ExportPanel";
import { PublicationCard } from "./PublicationCard";

/**
 * Review & reports (BP-01 FR-59, U6; task 059): the integrity checklist for
 * the latest saved version, submit for review, approve or return it, and the
 * report exports. The server builds the checklist and enforces every rule
 * again on each action: only the plan approver approves or returns, and
 * approval is refused while anything below blocks it.
 */

const STATE: Record<ChecklistState, { label: string; tone: "neutral" | "blue" | "amber"; mark: string }> = {
  pass: { label: "Pass", tone: "blue", mark: "✓" },
  attention: { label: "Needs attention", tone: "neutral", mark: "!" },
  blocked: { label: "Blocks approval", tone: "amber", mark: "✕" },
};

const STATUS_TEXT: Record<ReviewState["status"], string> = { draft: "Draft", "under-review": "Under review", approved: "Approved", superseded: "Superseded" };
const when = (iso: string | null) => (iso ? iso.slice(0, 16).replace("T", " ") + " UTC" : "");

export function ReviewView({ planId, version, dirty, scenarioId }: { planId: string; version: number; dirty: boolean; scenarioId: string | null }) {
  const router = useRouter();
  const [state, setState] = useState<ReviewState | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"submit" | "approve" | "reject" | null>(null);
  const [actionError, setActionError] = useState<{ message: string; reasons: string[] } | null>(null);
  const [plan, setPlan] = useState("");
  const [reason, setReason] = useState("");
  const [returning, setReturning] = useState(false);
  const ids = { plan: useId(), reason: useId() };

  const load = useCallback(async () => {
    const r = await fetch(`/api/admin/plan/${encodeURIComponent(planId)}/review`, { cache: "no-store" });
    const body = (await r.json().catch(() => ({}))) as ReviewState & { error?: string };
    if (!r.ok) throw new Error(body.error ?? `The review could not be loaded (${r.status})`);
    return body;
  }, [planId]);

  useEffect(() => {
    let live = true;
    load()
      .then((s) => live && setState(s))
      .catch((err: Error) => live && setLoadError(err.message));
    return () => {
      live = false;
    };
  }, [load]);

  async function act(action: "submit" | "approve" | "reject") {
    if (!state) return;
    setBusy(action);
    setActionError(null);
    try {
      const res = await fetch(`/api/admin/plan/${encodeURIComponent(planId)}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "If-Match": state.headEtag },
        body: JSON.stringify({ action, version: state.version, ...(action === "submit" ? { note: plan } : action === "reject" ? { note: reason } : {}) }),
      });
      const body = (await res.json().catch(() => ({}))) as Partial<ReviewState> & { error?: string; code?: string; reasons?: string[] };
      if (!res.ok) {
        setActionError({
          message: body.code === "CONFLICT" ? "This plan changed since you opened it. Reload the page to review the latest version" : (body.error ?? `That did not work (${res.status})`),
          reasons: body.reasons ?? [],
        });
        if (body.code === "BLOCKED" || body.code === "STATE") setState(await load());
        return;
      }
      setState(body as ReviewState);
      setPlan("");
      setReason("");
      setReturning(false);
      router.refresh();
    } finally {
      setBusy(null);
    }
  }

  const action = `${pill} ${pillOff} min-h-9 px-3.5 text-[13px] disabled:cursor-not-allowed disabled:opacity-50`;
  const primary = `${pill} ${pillAccent} min-h-9 px-3.5 text-[13px] disabled:cursor-not-allowed disabled:opacity-50`;

  return (
    <div className="space-y-8">
      <section className="space-y-4" aria-labelledby="review-heading">
        <div className="space-y-1">
          <h2 id="review-heading" className="text-lg font-semibold">
            Review and approval
          </h2>
          <p className="text-[13px] text-fg-mid">The checklist covers the latest saved version on its base scenario, recalculated on the server. Only the plan approver approves or returns a plan.</p>
        </div>

        {loadError ? <ErrorAlert message="The review is not available" hint={loadError} /> : null}
        {!state && !loadError ? <p className="text-sm text-fg-mid">Running the checklist…</p> : null}

        {state ? (
          <>
            <StatusCard state={state} />
            {dirty ? (
              <div role="status" className="rounded-lg border border-[#e6c891] bg-[#fdf7ec] px-4 py-3 text-[14px]">
                You have unsaved changes. Review covers saved version {state.version}; save a draft first to include them.
              </div>
            ) : null}
            <Checklist items={state.checklist} />

            {actionError ? (
              <ErrorAlert message={actionError.message} hint={actionError.reasons.length ? "Resolve these first:" : "Nothing was changed."}>
                {actionError.reasons.length ? (
                  <ul className="mt-2 list-disc space-y-1 pl-5 text-[14px]">
                    {actionError.reasons.map((r) => (
                      <li key={r}>{r}</li>
                    ))}
                  </ul>
                ) : null}
              </ErrorAlert>
            ) : null}

            {state.locked ? null : state.status === "draft" ? (
              <div className={`${card} space-y-3 p-4`}>
                <h3 className="text-[15px] font-medium">Submit version {state.version} for review</h3>
                {state.shortfall ? (
                  <div className="space-y-1.5">
                    <label htmlFor={ids.plan} className="text-[13px] font-medium">
                      Corrective plan for the funding shortfall
                    </label>
                    <p className="text-[13px] text-fg-mid">Cash falls short in this plan. Approval needs a documented corrective plan: what closes the gap, and by when.</p>
                    <textarea id={ids.plan} rows={4} maxLength={2000} className="w-full rounded-md border border-line-strong bg-surface px-3 py-2 text-[14px]" value={plan} onChange={(e) => setPlan(e.target.value)} />
                  </div>
                ) : (
                  <p className="text-[13px] text-fg-mid">Any planner can submit. The approver then approves it or returns it with a reason.</p>
                )}
                <button type="button" className={primary} disabled={dirty || busy !== null} onClick={() => act("submit")}>
                  {busy === "submit" ? "Submitting…" : "Submit for review"}
                </button>
              </div>
            ) : state.status === "under-review" ? (
              state.canApprove ? (
                <div className={`${card} space-y-3 p-4`}>
                  <h3 className="text-[15px] font-medium">Decide on version {state.version}</h3>
                  {state.blockers.length ? <p className="text-[13px] text-fg-mid">Approval is blocked until the items marked “Blocks approval” are resolved. You can return the plan with a reason.</p> : null}
                  <div className="flex flex-wrap gap-2">
                    <button type="button" className={primary} disabled={busy !== null || state.blockers.length > 0 || dirty} onClick={() => act("approve")}>
                      {busy === "approve" ? "Approving…" : "Approve"}
                    </button>
                    <button type="button" className={action} aria-expanded={returning} disabled={busy !== null} onClick={() => setReturning((r) => !r)}>
                      Return to draft
                    </button>
                  </div>
                  {returning ? (
                    <div className="space-y-1.5">
                      <label htmlFor={ids.reason} className="text-[13px] font-medium">
                        Reason for returning the plan
                      </label>
                      <textarea id={ids.reason} rows={3} maxLength={2000} className="w-full rounded-md border border-line-strong bg-surface px-3 py-2 text-[14px]" value={reason} onChange={(e) => setReason(e.target.value)} />
                      <button type="button" className={action} disabled={busy !== null || !reason.trim()} onClick={() => act("reject")}>
                        {busy === "reject" ? "Returning…" : "Return with this reason"}
                      </button>
                    </div>
                  ) : null}
                </div>
              ) : (
                <p className="text-[14px] text-fg-mid">Waiting for the plan approver. Saving a change withdraws this version from review.</p>
              )
            ) : null}
            {state.locked ? null : <PublicationCard planId={planId} approvedVersion={state.approvedVersion} />}
          </>
        ) : null}
      </section>

      <section aria-label="Reports and exports" className="min-w-0 border-t border-line pt-6">
        <ExportPanel planId={planId} version={version} scenarioId={scenarioId} dirty={dirty} />
      </section>
    </div>
  );
}

function StatusCard({ state }: { state: ReviewState }) {
  const rows: [string, string][] = [];
  if (state.submittedBy) rows.push(["Submitted", `${when(state.submittedAt)} by ${state.submittedBy}`]);
  if (state.approvedBy) rows.push(["Approved", `${when(state.approvedAt)} by ${state.approvedBy}`]);
  if (state.rejectedBy) rows.push(["Returned", `${when(state.rejectedAt)} by ${state.rejectedBy}`]);
  return (
    <div className={`${card} space-y-3 p-4`}>
      <div className="flex flex-wrap items-center gap-2 text-[14px]">
        <span className="font-medium">Version {state.version}</span>
        {state.locked ? <Badge>Locked reference</Badge> : <Badge tone={state.status === "approved" ? "blue" : state.status === "under-review" ? "amber" : "neutral"}>{STATUS_TEXT[state.status]}</Badge>}
        {state.approvedVersion && state.approvedVersion !== state.version ? <span className="text-fg-mid">Version {state.approvedVersion} is the approved plan.</span> : null}
        <span className="text-[12px] text-fg-mid">Input hash {state.inputHash.slice(0, 12)}</span>
      </div>
      {rows.length ? (
        <dl className="grid gap-x-4 gap-y-1 text-[13px] sm:grid-cols-[auto_1fr]">
          {rows.map(([k, v]) => (
            <div key={k} className="contents">
              <dt className="text-fg-mid">{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      {state.rejectionReason && state.status === "draft" ? (
        <div className="text-[13px]">
          <p className="text-fg-mid">Reason given</p>
          <p className="whitespace-pre-line">{state.rejectionReason}</p>
        </div>
      ) : null}
      {state.correctivePlan ? (
        <div className="text-[13px]">
          <p className="text-fg-mid">Corrective plan for the funding shortfall</p>
          <p className="whitespace-pre-line">{state.correctivePlan}</p>
        </div>
      ) : null}
    </div>
  );
}

function Checklist({ items }: { items: ChecklistItem[] }) {
  return (
    <ul className="divide-y divide-line rounded-2xl border border-line bg-white" aria-label="Integrity checklist">
      {items.map((i) => {
        const s = STATE[i.state];
        return (
          <li key={i.id} className="flex flex-wrap items-start gap-x-4 gap-y-1 px-4 py-3">
            <div className="flex min-w-[16rem] flex-1 items-start gap-2">
              <span aria-hidden className={`mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold ${i.state === "pass" ? "bg-[#e8eefb] text-[#2b4c9b]" : i.state === "blocked" ? "bg-[#fdf0dc] text-[#8a4f00]" : "bg-[#efefef] text-fg-mid"}`}>
                {s.mark}
              </span>
              <div className="min-w-0">
                <p className="text-[14px] font-medium">{i.label}</p>
                <ul className="mt-0.5 space-y-0.5 text-[13px] text-fg-mid">
                  {i.reasons.map((r) => (
                    <li key={r}>{r}</li>
                  ))}
                </ul>
              </div>
            </div>
            <Badge tone={s.tone}>{s.label}</Badge>
          </li>
        );
      })}
    </ul>
  );
}
