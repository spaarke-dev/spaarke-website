"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";

import type { InvestorReference } from "@/components/scenario/investor/Results";
import type { LabStatus } from "@/components/scenario/chrome";
import type { InvestorViewId } from "@/components/scenario/investor/views";
import {
  NO_SELECTION,
  axisChoices,
  inferSelection,
  labLinkSearch,
  modelFor,
  parseLabLink,
  reportById,
  reportsFor,
  resolveAxisChange,
  type PendingAxisChange,
  type Selection,
} from "@/components/scenario/investor/shell-state";
import { axisDefaults, resolveInputs } from "@/lib/scenario/state";
import { sanitizeSelection, type AxisOption, type AxisSet, type SetSegments } from "@/lib/scenario/axis-options";
import { reportForModel } from "@/lib/reports/reports";
import type { ReportTab, ReportTarget } from "@/lib/reports/types";
import type { LabRelease } from "@/lib/reports/release-identity";
import type { OptionAxis } from "@/lib/scenario/catalog";
import { clearViewDetail, setViewDetail } from "./view-detail";
import { ScenarioMenus, type PresetGroup } from "./ScenarioMenus";
import { AboutButton, AboutPanel } from "./AboutScenarioLab";
import { LabShell } from "./LabShell";
import { ReportView } from "@/components/reports/ReportView";
import { DataExport } from "@/components/reports/DataExport";
import { PrintAnalysisMenu } from "@/components/scenario/chrome";
import { REPORT_INTEGER_KEYS, runReport } from "@/components/scenario/investor/report-run";
import type { InvestorInputs } from "@/lib/scenario/investor";
import { V5_0505_KEYS, type InvestorV5Inputs } from "@/lib/scenario/commercial/types";
import { snapshot, type Snapshot } from "@/lib/scenario/types";
import { INVESTOR_ENGINE_VERSION } from "@/lib/scenario/investor";
import { INVESTOR_V5_ENGINE_VERSION } from "@/lib/scenario/investor-v5";
import { InvestorLab, LAB_ACTION, LAB_ACTION_OFF, labDisclosure } from "@/components/scenario/investor/InvestorLab";
import type { PrintMode } from "@/lib/reports/print-modes";

/**
 * The Scenario Lab in the investor workspace (Engagement Method FR-27, FR-12).
 * The approved set is the baseline; the participant's own working copy
 * autosaves privately to the server through the scenario routes, the same on
 * every device. Sharing with colleagues in the engagement is one explicit,
 * confirmed step. Every investor sees the same views: there is no setting to
 * choose them, and the staff-only dilution view is never part of this bundle.
 * Nothing here logs or sends assumptions anywhere but those routes.
 *
 * The edition is the model the program is served (BP-02 FR-80): investor-v4,
 * or investor-v5 once its set is approved. The routes accept only the served
 * engine, so the page and the routes cannot disagree.
 *
 * The lab shell (BP-03 task 034): a scenario bar (firm profile, business
 * scenario, investment case; v5 sets that carry options) above a report
 * selector, R0 to R5 for investors. The selected report shows its question
 * and its evidence models; `?report=` opens a report and the legacy
 * `?view=<model>` opens the report that owns the model. The selections are
 * saved with the working copy. Pure logic lives in shell-state.ts.
 *
 * The report screens (BP-03 task 035, v5): ReportView renders the selected
 * report's exhibits from the working copy, with its assumptions editable in
 * place; R0's links select a report the same way the report selector does.
 * Each report has three views (Analysis, Data, Assumptions); `navigate`
 * opens any of them, with `?report=&tab=&exhibit=&table=` kept in step.
 *
 * Print Analysis (BP-03 tasks 050, 051, v5): the PDF menu's "Print analysis"
 * stores the scenario as a snapshot through the print route, then opens the
 * print page for that snapshot id in a new tab, where it prints.
 */

/** Assumptions by key: both editions' inputs, read and written by key. */
type Values = Record<string, number>;
type Preset = { id: string; label: string; inputs: Values };

type Shared = {
  id: string;
  engineVersion: string;
  openInputs: Values | null;
  olderEngine: boolean;
  author: { contactId: string; name: string };
  title?: string;
  createdAt: string;
};

type SaveState = "idle" | "loading" | "saving" | "saved" | "conflict" | "error";

const API = "/api/engagement/scenarios";
/** The view title, as investor-sections' H1 (not imported: that module is server-only). */
const H1 = "font-display text-[32px] leading-tight font-medium tracking-[-0.02em] sm:text-[40px]";
const SAVE_DELAY_MS = 800;
/** The end of the shell, just above the model views of the earlier edition (the v5 lab shows none). */
const MODELS_ID = "lab-report-models";
/** The growth inputs Segment and Method set (Ralph's UAT, 2026-12-13). */
const GROWTH_KEYS = [
  "launches1",
  "launches2",
  "launches3",
  "launches4",
  "launches5",
  "launchDriver",
  "revenueTarget5",
  // Engine 05.05: the signings by size and their timing travel with a case.
  ...V5_0505_KEYS,
] as const;

async function readJson(res: Response): Promise<Record<string, unknown>> {
  try {
    return (await res.json()) as Record<string, unknown>;
  } catch {
    return {};
  }
}

function when(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

export function InvestorLabWorkspace({
  edition = "v4",
  initialPreset,
  baseline,
  status,
  disclosure,
  presets,
  reference,
  startGuided,
  builder = true,
  held,
  heldMissing,
  engagementName,
  ownContactId,
  title,
  versionLabel,
  headingId,
  axes,
  released,
}: {
  /** The model the program is served; v4 until the v5 set is approved. */
  edition?: "v4" | "v5";
  /** v5: the preset the published assumptions match (the set's default). */
  initialPreset?: string;
  baseline: Values;
  status: LabStatus;
  disclosure?: string;
  presets?: Preset[];
  reference?: InvestorReference;
  /** Open the guided walkthrough on load (from Overview's link). */
  startGuided?: boolean;
  /** Whether the Scenario Builder is shown (features.ts). Default true. */
  builder?: boolean;
  /** A change the assistant modeled (FR-40): applied over the working copy, unsaved until kept. */
  held?: Values;
  /** The link named a change that has expired or is not theirs. */
  heldMissing?: boolean;
  engagementName: string;
  ownContactId: string;
  /** The page's title. */
  title: string;
  /** "Engine v05.02 | Model v05.01", shown small beside the title (Ralph, 2026-12-12 and 2026-12-13). */
  versionLabel?: string;
  headingId: string;
  /** v5: the scenario bar's options as served to investors (hidden options are already removed on the server). */
  axes?: { profiles: AxisOption[]; scenarios: AxisOption[]; investmentCases: AxisOption[]; segments?: SetSegments };
  /**
   * v5: the investor release, once one is published and verified (task 063).
   * The lab opens on its snapshot's inputs, and while they are unchanged its
   * pinned exhibits print the release's identity. The lab still calculates live.
   */
  released?: LabRelease;
}) {
  // Investors only: the staff lab is a separate admin surface (R6 stays out, decision M6).
  const viewer = "investor" as const;
  const engine = edition === "v5" ? "investor-v5" : "investor";
  // Before the first save the lab opens on the released snapshot when there is one (task 063),
  // otherwise on the set's default case, if it names one (v5: premium).
  const opening = released ? { ...released.inputs } : { ...baseline, ...(presets?.find((p) => p.id === initialPreset)?.inputs ?? {}) };
  const [aboutOpen, setAboutOpen] = useState(false);
  const aboutId = `${useId()}-about`;
  const [value, setValue] = useState<Values>(opening);
  // The scenario bar (v5): the set's options, the selections and an axis change waiting for an answer.
  const axisSet = useMemo<AxisSet | null>(
    () => (edition === "v5" && axes ? { inputs: baseline as unknown as InvestorV5Inputs, ...axes } : null),
    [edition, axes, baseline],
  );
  const choices = axisSet ? axisChoices(axisSet, viewer) : [];
  const [selection, setSelectionState] = useState<Selection>(() =>
    axisSet ? inferSelection(axisSet, opening, { ...NO_SELECTION, scenario: initialPreset ?? null }, viewer) : NO_SELECTION,
  );
  // Read by the save that follows a change, which may run before React re-renders.
  const selectionRef = useRef<Selection>(selection);
  const setSelection = (next: Selection) => {
    selectionRef.current = next;
    setSelectionState(next);
  };
  const [pendingAxis, setPendingAxis] = useState<PendingAxisChange | null>(null);
  const axisConfirm = useRef<HTMLDivElement | null>(null);
  const [save, setSave] = useState<SaveState>("loading");
  const [message, setMessage] = useState("");
  const [firmNotice, setFirmNotice] = useState(false);
  // A change waits a moment before it is saved; until then it is unsaved.
  const [dirty, setDirty] = useState(false);
  const [shared, setShared] = useState<Shared[] | null>(null);
  const [pending, setPending] = useState<Snapshot<Values> | null>(null);
  // Sharing one of the investor's named scenarios carries its name (FR-41).
  const [pendingName, setPendingName] = useState<string | null>(null);
  const [sharing, setSharing] = useState(false);
  const [shareNote, setShareNote] = useState("");
  const [printing, setPrinting] = useState(false);
  const [printNote, setPrintNote] = useState("");
  // The assistant's change, applied but not saved: what to go back to on Discard.
  const [review, setReview] = useState<Values | null>(null);
  const [heldNote, setHeldNote] = useState(heldMissing ? "That change from the assistant has expired. Ask again to model it." : "");
  const etag = useRef<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const loaded = useRef(false);
  const dialog = useRef<HTMLDivElement | null>(null);

  // The report and its evidence model: opened by address (?report=, or an assistant
  // citation's legacy ?view=funding), and reported to the assistant by id only (EM FR-28).
  const search = useSearchParams();
  const link = useMemo(() => parseLabLink(search, viewer), [search]);
  const [reportId, setReportId] = useState<string>(link.report);
  const [labView, setLabView] = useState<string | null>(link.model);
  // The report's view and the exhibit or table to bring into view (executive summary design v02).
  const [drill, setDrill] = useState<{ tab: ReportTab; exhibit?: string; table?: string }>({ tab: link.tab ?? "analysis", exhibit: link.exhibit, table: link.table });
  useEffect(() => {
    setReportId(link.report);
    setLabView(link.model);
    setDrill({ tab: link.tab ?? "analysis", exhibit: link.exhibit, table: link.table });
  }, [link.report, link.model, link.tab, link.exhibit, link.table]);
  const reports = reportsFor(viewer);
  const report = reportById(reportId, viewer) ?? reports[0];
  const activeModel = modelFor(report, labView);
  useEffect(() => {
    const sel = axisSet ? selection : null;
    setViewDetail({
      ...(activeModel ? { labView: activeModel } : {}),
      report: report.reportId,
      ...(sel
        ? {
            selection: {
              ...(sel.profile ? { profile: sel.profile } : {}),
              ...(sel.scenario ? { scenario: sel.scenario } : {}),
              ...(sel.investment ? { investment: sel.investment } : {}),
            },
          }
        : {}),
    });
  }, [activeModel, report.reportId, selection, axisSet]);
  useEffect(() => () => clearViewDetail(), []);
  /** The address follows the report, model and view, so a link or a reload opens the same place. */
  const writeLink = (nextReport: string, model: string | null, at: Omit<ReportTarget, "report"> = {}) => {
    const url = new URL(window.location.href);
    window.history.replaceState(window.history.state, "", url.pathname + labLinkSearch(url.search, nextReport, model, at) + url.hash);
  };

  const loadShared = useCallback(async () => {
    try {
      const res = await fetch(`${API}/shared?engine=${engine}`, { cache: "no-store" });
      const body = await readJson(res);
      setShared(res.ok && Array.isArray(body.scenarios) ? (body.scenarios as Shared[]) : []);
    } catch {
      setShared([]);
    }
  }, [engine]);

  // The working copy, once, then the colleagues' shared scenarios.
  useEffect(() => {
    let live = true;
    let refreshed: Values | null = null;
    (async () => {
      try {
        const res = await fetch(`${API}/work?engine=${engine}`, { cache: "no-store" });
        const body = await readJson(res);
        const work = body.work as { inputs: Values; etag: string; selection?: unknown; firmTermsFrom?: string | null } | null | undefined;
        if (!live) return;
        const saved = res.ok && work ? work.inputs : opening;
        if (res.ok && work) {
          setValue(work.inputs);
          etag.current = work.etag || null;
          // Saved under an earlier set: it now has the current set's firm terms (Ralph, 2026-12-14); saved below so it says so once.
          if (work.firmTermsFrom !== undefined) {
            setFirmNotice(true);
            refreshed = work.inputs;
          }
          // Saved with the scenario bar: its selections; saved before it: inferred from the inputs.
          if (axisSet)
            setSelection(
              work.selection ? sanitizeSelection(work.selection, axisSet, viewer) : inferSelection(axisSet, work.inputs, selectionRef.current, viewer),
            );
        }
        if (res.ok && held && Object.keys(held).length) {
          setValue({ ...saved, ...held });
          setReview(saved);
        }
        if (held || heldMissing) {
          // The id has done its work; a reload shows the saved scenario.
          const url = new URL(window.location.href);
          url.searchParams.delete("open");
          window.history.replaceState(null, "", url.toString());
        }
        setSave(res.ok ? "idle" : "error");
        if (!res.ok) setMessage(typeof body.error === "string" ? body.error : "Your saved scenario could not be loaded.");
      } catch {
        if (live) {
          setSave("error");
          setMessage("Your saved scenario could not be loaded.");
        }
      } finally {
        loaded.current = true;
      }
      if (live && refreshed && !held) void persist(refreshed);
    })();
    void loadShared();
    return () => {
      live = false;
    };
    // Once, on arrival: the held change belongs to this page load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadShared]);

  const persist = useCallback(async (inputs: Values) => {
    setSave("saving");
    try {
      const res = await fetch(`${API}/work`, {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ engine, inputs, etag: etag.current, ...(axisSet ? { selection: selectionRef.current } : {}) }),
      });
      const body = await readJson(res);
      if (res.ok) {
        etag.current = typeof body.etag === "string" ? body.etag : etag.current;
        setSave("saved");
        setMessage("");
      } else if (res.status === 409) {
        setSave("conflict");
        setMessage(typeof body.error === "string" ? body.error : "This scenario changed on another device.");
      } else {
        // An invalid combination is shown by the lab itself; it is saved once it is valid again.
        setSave(res.status === 400 ? "idle" : "error");
        setMessage(res.status === 400 ? "" : typeof body.error === "string" ? body.error : "That was not saved. Please try again.");
      }
    } catch {
      setSave("error");
      setMessage("That was not saved. Check your connection.");
    }
  }, [engine, axisSet]);

  const change = (next: Values) => {
    setValue(next);
    // Under review, edits stay unsaved too until the participant keeps them.
    if (!loaded.current || save === "conflict" || review) return;
    setDirty(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      setDirty(false);
      void persist(next);
    }, SAVE_DELAY_MS);
  };

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  useEffect(() => {
    if (pending) dialog.current?.focus();
  }, [pending]);

  const confirmShare = async () => {
    if (!pending) return;
    setSharing(true);
    try {
      const res = await fetch(`${API}/share`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ engine, inputs: pending.inputs, ...(pendingName ? { name: pendingName } : {}) }),
      });
      const body = await readJson(res);
      if (res.ok) {
        setShareNote("Shared. Colleagues in your workspace can open it below.");
        setPending(null);
        void loadShared();
      } else {
        setShareNote(typeof body.error === "string" ? body.error : "That was not shared. Please try again.");
      }
    } catch {
      setShareNote("That was not shared. Check your connection.");
    } finally {
      setSharing(false);
    }
  };

  /** Stores the scenario as a print snapshot, then opens its analysis to print (tasks 050, 051). */
  const printAnalysis = async (mode: PrintMode, scenario?: { inputs: object; selection?: unknown }) => {
    // The tab opens inside the click, as browsers require; it goes to the stored print once it exists.
    const tab = window.open("", "_blank");
    setPrinting(true);
    setPrintNote("");
    try {
      const res = await fetch(`${API}/print`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ engine, inputs: scenario?.inputs ?? value, mode, ...(axisSet ? { selection: scenario?.selection ?? selectionRef.current } : {}) }),
      });
      const body = await readJson(res);
      const snap = body.snapshot as { id?: unknown; url?: unknown } | undefined;
      if (res.ok && snap && typeof snap.url === "string" && typeof snap.id === "string") {
        const url = `${snap.url}&print=1`;
        if (tab) tab.location.href = url;
        else window.location.assign(url);
        setPrintNote(`Stored as snapshot ${snap.id}. The analysis opens in a new tab, ready to print or save as PDF.`);
      } else {
        tab?.close();
        setPrintNote(typeof body.error === "string" ? body.error : "That analysis was not stored. Please try again.");
      }
    } catch {
      tab?.close();
      setPrintNote("That analysis was not stored. Check your connection.");
    } finally {
      setPrinting(false);
    }
  };

  /**
   * Opens a preset or saved scenario. (Its note naming the models the change
   * reaches was removed in Ralph's UAT, 2026-12-13: the reports show it.)
   */
  const openScenario = (next: Values) => {
    // A scenario opened without selections: the chips show the options that explain it.
    if (axisSet) setSelection(inferSelection(axisSet, next, selectionRef.current, viewer));
    setPendingAxis(null);
    change(next);
  };
  /** A model: within the report on screen, or by opening the report that owns it. */
  const pickView = (id: string) => {
    const owner = report.evidence.includes(id) ? report.reportId : reportById(reportForModel(id), viewer)?.reportId;
    if (!owner) return;
    const at = owner === report.reportId ? drill : { tab: "analysis" as const };
    setReportId(owner);
    setLabView(id);
    if (owner !== report.reportId) setDrill(at);
    writeLink(owner, id, at);
  };
  /**
   * A drill-down destination: a report, its view, and an exhibit or table to
   * bring into view. Within a report the evidence model stays; the scenario
   * never changes (switching views never resets assumptions).
   */
  const navigate = (target: ReportTarget) => {
    const same = target.report === report.reportId;
    const model = same ? labView : null;
    const at = { tab: target.tab ?? "analysis", exhibit: target.exhibit, table: target.table };
    setReportId(target.report);
    setLabView(model);
    setDrill(at);
    writeLink(target.report, model, at);
  };
  const pickReport = (id: string) => navigate({ report: id });

  // The lab opens on the set's cases (owner, 2026-12-14: Plan Case by default, then Downside and
  // Upside). Segment, Method and Firm mix are gone from the action row; the Builder is where an
  // investor models another mix or growth driver. A case brings its own growth (the launches, the
  // launch driver, the signings by size and their timing), so choosing one never asks to keep the
  // investor's growth: those inputs are always the chosen case's.
  const growthOf = (v: Values): Values => Object.fromEntries(GROWTH_KEYS.map((k) => [k, v[k] ?? 0]));
  const withoutGrowth = (v: Values, sel: Selection): Values => (axisSet ? { ...v, ...growthOf(axisDefaults(axisSet, sel) as unknown as Values) } : v);
  /** A case opened on its own values: the other selections stay, every change of the investor's goes. */
  const openCase = (id: string) => {
    if (!axisSet) return;
    const next = { ...selection, scenario: id };
    setPendingAxis(null);
    setSelection(next);
    change(resolveInputs(axisSet, { ...next, overrides: {} }) as unknown as Values);
  };
  const answerAxis = (choice: "keep" | "replace" | "cancel") => {
    const p = pendingAxis;
    setPendingAxis(null);
    if (!p || !axisSet || choice === "cancel") return;
    const done = resolveAxisChange(axisSet, withoutGrowth(value, selection), selection, p, choice);
    setSelection({ profile: done.state.profile, scenario: done.state.scenario, investment: done.state.investment });
    change(done.inputs as unknown as Values);
  };
  useEffect(() => {
    if (pendingAxis) axisConfirm.current?.focus();
  }, [pendingAxis]);
  const optionLabel = (axis: OptionAxis, id: string | null) =>
    id === null ? "Not selected" : (choices.find((c) => c.axis === axis)?.options.find((o) => o.id === id)?.label ?? id);
  // The scenario on each exhibit's identity line: the case (and an investment case, where offered).
  // The firm mix option is not named: under signings by size the case sets the mix itself.
  const scenarioLabel =
    choices
      .filter((c) => c.axis !== "profile" && selection[c.axis] !== null)
      .map((c) => optionLabel(c.axis, selection[c.axis]))
      .join(" · ") || "Your scenario";
  // The report screens read one engine run per set of inputs (v5 only).
  const reportRun = useMemo(() => (edition === "v5" ? runReport(value as unknown as InvestorV5Inputs) : null), [edition, value]);

  // Presets (Ralph's UAT, 2026-12-13): the business scenarios, and any firm mix that is not a segment
  // (the pitch deck basis), which goes back to the set's own launch plan.
  const presetGroups: PresetGroup[] | undefined = axisSet
    ? [
        ...(choices.find((c) => c.axis === "scenario")
          ? [
              {
                heading: "Business plan",
                items: choices
                  .find((c) => c.axis === "scenario")!
                  .options.map((o) => ({ key: o.id, label: o.label, on: selection.scenario === o.id, pick: () => openCase(o.id) })),
              },
            ]
          : []),
      ]
    : undefined;
  // Reset (the Presets menu's icon): back to what the segment, method and business scenario set.
  const labBaseline = axisSet ? (axisDefaults(axisSet, selection) as unknown as Values) : baseline;
  // What the selections set: the presets' values with the segment's launch plan. Reset returns here, and the\n  // Assumptions view compares against it, so a segment's own launches never read as the investor's changes.
  const selectionBaseline: Values = { ...(labBaseline as Values) };
  const resetScenario = () => {
    setPendingAxis(null);
    change(selectionBaseline);
  };
  // Reset and "reset these" go back to the selections' values, not past them (T7).

  const open = (s: Shared) => {
    if (!s.openInputs) return;
    if (axisSet) setSelection(inferSelection(axisSet, s.openInputs, selectionRef.current, viewer));
    setPendingAxis(null);
    change(s.openInputs);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Just Saved or Unsaved (Ralph, 2026-12-09); a failure still says what went wrong.
  const saveLine = save === "loading" ? "" : review || save === "saving" || dirty ? "Unsaved" : save === "saved" || save === "idle" ? "Saved" : message;

  const keepHeld = () => {
    setReview(null);
    setHeldNote("");
    void persist(value);
  };
  const discardHeld = () => {
    if (review) setValue(review);
    setReview(null);
    setHeldNote("");
  };

  // "About" beside the title; the engine and model version inside it (Ralph, 2026-12-16).
  const titleBlock = (
    <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
      <h1 id={headingId} className={H1}>
        {title}
      </h1>
      <AboutButton open={aboutOpen} onToggle={() => setAboutOpen((o) => !o)} controls={aboutId} />
    </div>
  );
  const aboutPanel = <AboutPanel open={aboutOpen} id={aboutId} version={versionLabel} />;
  // The report's (i) notes: the activation disclosure, as InvestorLab words it.
  const labNotes = [labDisclosure((value as { activationRamp?: number }).activationRamp ?? 1, disclosure)].filter((n): n is string => Boolean(n));

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 pt-8">
      {/* The title is on the action row, with Presets, Builder and Save right-justified; About follows it (Ralph's UAT, 2026-12-14). */}

      {(review || heldNote) && (
        <div role="status" className="border-line flex flex-wrap items-center gap-3 rounded-2xl border bg-[#f6f6f4] px-5 py-4 print:hidden">
          <p className="min-w-0 flex-1 text-[15px]">
            {review ? "The change from Spaarke’s AI assistant is applied below and not saved. Keep it to save it as your scenario, or discard it." : heldNote}
          </p>
          {review ? (
            <div className="flex gap-2">
              <button type="button" onClick={keepHeld} className="min-h-10 rounded-full bg-[#4060DC] px-4 text-[14px] font-medium text-white focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:ring-offset-2 focus-visible:outline-none">
                Keep this change
              </button>
              <button type="button" onClick={discardHeld} className="min-h-10 rounded-full border border-black px-4 text-[14px] font-medium hover:bg-black hover:text-white focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:ring-offset-2 focus-visible:outline-none">
                Discard
              </button>
            </div>
          ) : (
            <button type="button" onClick={() => setHeldNote("")} className="text-fg-mid min-h-10 px-2 text-[14px] underline">
              Dismiss
            </button>
          )}
        </div>
      )}

      <InvestorLab
        {...(edition === "v5"
          ? {
              edition: "v5" as const,
              value: value as unknown as InvestorV5Inputs,
              baseline: selectionBaseline as unknown as InvestorV5Inputs,
              onChange: change as unknown as (n: InvestorV5Inputs) => void,
              presets: presets as { id: string; label: string; inputs: Partial<InvestorV5Inputs> }[] | undefined,
              // Share from the Builder's report tools (Ralph, 2026-12-16): the Builder's draft opens the same confirmation
              // in "Shared in your workspace", never the lab's working copy. The lab's own Share button shows only
              // without host menus, so it stays hidden here.
              onShareRequest: (s: Snapshot<InvestorV5Inputs>) => {
                setShareNote("");
                setPendingName(null);
                setPending(s as unknown as Snapshot<Values>);
              },
            }
          : { value: value as unknown as InvestorInputs, baseline: baseline as unknown as InvestorInputs, onChange: change as unknown as (n: InvestorInputs) => void, presets: presets as { id: string; label: string; inputs: Partial<InvestorInputs> }[] | undefined })}
        initialPreset={initialPreset}
        released={edition === "v5" ? released : undefined}
        printAnalysis={edition === "v5" ? { onPrint: (mode, scenario) => void printAnalysis(mode, scenario), busy: printing } : undefined}
        // The Scenario Builder (task 111) saves its draft per program, so a reload resumes it.
        builderProgram={edition === "v5" ? engagementName : undefined}
        scenarioLabel={edition === "v5" ? scenarioLabel : undefined}
        status={status}
        disclosure={disclosure}
        presetPills={false}
        reference={reference}
        startGuided={startGuided}
        builder={builder}
        // The Wizard starts from the scenario bar and, on Use, sets it to the Wizard's selections (task 042).
        // Investors never see the investment case there until R6 is released (decision M10).
        axes={
          axisSet
            ? {
                set: axisSet,
                choices,
                selection,
                onSelection: (next: Selection) => {
                  setPendingAxis(null);
                  setSelection(next);
                },
              }
            : undefined
        }
        // Owner decision (2026-12-16): the reports cover the models, so the v5 lab shows no model views below the report.
        // report.evidence still routes legacy ?view=<model> links to the report that owned the model. The earlier
        // edition, which has no report screen, keeps its models.
        views={edition === "v5" ? [] : (report.evidence as InvestorViewId[])}
        view={activeModel ?? undefined}
        onViewChange={pickView}
        beforeViews={
          <>
          <div className="-mt-2 mb-4">
            {aboutPanel}
            {firmNotice && (
              <p role="status" data-firm-terms-notice="" className="mt-3 flex items-start gap-3 rounded-2xl bg-black/[0.04] px-4 py-3 text-[15px] text-black/75 print:hidden">
                <span className="flex-1">Your saved scenario now uses the latest assumptions for firm sizes, revenue, operating spend, pricing and launch costs. Your signings and funding choices are unchanged.</span>
                <button type="button" onClick={() => setFirmNotice(false)} className="shrink-0 font-medium text-[#2f4bc0] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2f4bc0]">
                  Dismiss
                </button>
              </p>
            )}
          </div>
          <LabShell
            pending={pendingAxis ? { ...pendingAxis, label: optionLabel(pendingAxis.axis, pendingAxis.next) } : null}
            pendingRef={axisConfirm}
            onAnswer={answerAxis}
            reports={reports}
            report={report}
            onReport={pickReport}
            modelsId={MODELS_ID}
            view={
              reportRun ? (
                <ReportView
                  report={report}
                  inputs={value as unknown as InvestorV5Inputs}
                  run={reportRun}
                  integerKeys={REPORT_INTEGER_KEYS}
                  onChange={change as unknown as (n: InvestorV5Inputs) => void}
                  scenarioLabel={scenarioLabel}
                  versionLine={versionLabel ?? "investor-v5"}
                  onReport={pickReport}
                  reports={reports}
                  baseline={selectionBaseline as unknown as InvestorV5Inputs}
                  tab={drill.tab}
                  exhibit={drill.exhibit}
                  table={drill.table}
                  onNavigate={navigate}
                  notes={labNotes}
                  printMenu={
                    edition === "v5" && review === null ? (
                      <PrintAnalysisMenu analysis={{ onPrint: (mode) => void printAnalysis(mode), busy: printing }} />
                    ) : undefined
                  }
                  renderExport={(tableIds) => (
                    <DataExport
                      reportId={report.reportId}
                      reportTitle={report.title}
                      tableIds={tableIds}
                      inputs={value}
                      scenarioLabel={scenarioLabel}
                      disabled={review !== null}
                    />
                  )}
                />
              ) : undefined
            }
          />
          </>
        }
        // One action row above the model menu (Ralph, 2026-12-13). Save keeps a named version;
        // the working scenario saves as you go (Ralph, 2026-12-09).
        // Segment and Method, before Wizard (Ralph's UAT, 2026-12-13).
        rowStart={undefined}
        rowTitle={titleBlock}
        aboutPanel={aboutPanel}
        disclosureElsewhere={Boolean(reportRun)}
        menus={
          <ScenarioMenus compact engine={engine} value={value} baseline={baseline} presets={presets} groups={presetGroups} presetsLabel={axisSet && selection.scenario ? optionLabel("scenario", selection.scenario) : undefined} locked={review !== null} onOpen={openScenario} onReset={resetScenario} />
        }
        rowEnd={
          <>
            <p aria-live="polite" className={`text-[14px] ${save === "error" || save === "conflict" ? "text-[#8b2525]" : "text-fg-mid"}`}>
              {saveLine}
            </p>
            {save === "conflict" && (
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="min-h-9 rounded-full border border-black px-4 text-[13px] font-medium hover:bg-black hover:text-white focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:ring-offset-2 focus-visible:outline-none"
              >
                Reload
              </button>
            )}
          </>
        }
      />

      {printNote && (
        <p role="status" className="text-fg-mid text-[14px] print:hidden">
          {printNote}
        </p>
      )}

      <section aria-labelledby="shared-lab-h" className="border-line border-t pt-6">
        {/* Share sits with what is shared, at the right (Ralph's UAT, 2026-12-13). */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="shared-lab-h" className="text-lg font-semibold tracking-tight">
            Shared in your workspace
          </h2>
          <button
            type="button"
            disabled={review !== null || (reportRun !== null && reportRun.result === null)}
            title="Share the scenario in the lab with colleagues in your workspace"
            onClick={() => {
              setShareNote("");
              setPendingName(null);
              setPending(snapshot("investor", edition === "v5" ? INVESTOR_V5_ENGINE_VERSION : INVESTOR_ENGINE_VERSION, value));
            }}
            className={`${LAB_ACTION} ${LAB_ACTION_OFF} print:hidden`}
          >
            Share
          </button>
        </div>
        <div className="mt-3 grid gap-3 empty:hidden">
        {pending && (
          <div
            ref={dialog}
            tabIndex={-1}
            role="dialog"
            aria-modal="false"
            aria-labelledby="share-lab-h"
            onKeyDown={(e) => {
              if (e.key === "Escape") setPending(null);
            }}
            className="border-line rounded-2xl border bg-white p-5 focus-visible:outline-none"
          >
            <h2 id="share-lab-h" className="text-lg font-semibold tracking-tight">
              {pendingName ? <>Share &ldquo;{pendingName}&rdquo; with your colleagues?</> : "Share this scenario with your colleagues?"}
            </h2>
            <p className="text-fg-mid mt-2 max-w-2xl text-[15px] leading-relaxed">
              Everyone in {engagementName}&rsquo;s workspace will see these assumptions and their results, with your name and the
              time. A shared scenario does not change afterwards; your own working scenario stays private and keeps saving.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={sharing}
                onClick={() => void confirmShare()}
                className="min-h-10 rounded-full bg-black px-5 text-[14px] font-medium text-white hover:bg-[#333] focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:ring-offset-2 focus-visible:outline-none disabled:opacity-50"
              >
                {sharing ? "Sharing…" : "Share with colleagues"}
              </button>
              <button
                type="button"
                onClick={() => setPending(null)}
                className="border-line-strong min-h-10 rounded-full border bg-white px-5 text-[14px] font-medium hover:border-black focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:ring-offset-2 focus-visible:outline-none"
              >
                Cancel
              </button>
            </div>
            {shareNote && (
              <p role="status" className="text-fg-mid mt-3 text-[14px]">
                {shareNote}
              </p>
            )}
          </div>
        )}
        {!pending && shareNote && (
          <p role="status" className="text-fg-mid text-[14px]">
            {shareNote}
          </p>
        )}
        </div>
        {shared === null ? (
          <p className="text-fg-mid mt-2 text-[15px]">Loading…</p>
        ) : shared.length === 0 ? (
          <p className="text-fg-mid mt-2 max-w-2xl text-[15px] leading-relaxed">
            Nothing shared yet. Use Share to share the scenario in the lab with your colleagues.
          </p>
        ) : (
          <ul className="mt-3 grid gap-2">
            {shared.map((s) => (
              <li key={s.id} className="border-line flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-white px-4 py-3">
                <div className="min-w-0">
                  <p className="text-[15px] font-medium">
                    {s.title ? <span className="[overflow-wrap:anywhere]">{s.title} · </span> : null}
                    {s.author.contactId === ownContactId ? "You" : s.author.name}
                    <span className="text-fg-low font-normal"> · {when(s.createdAt)}</span>
                  </p>
                  {s.olderEngine && (
                    <p className="text-fg-low mt-0.5 text-[13px]">
                      Shared under an earlier version of the model; it opens over today&rsquo;s assumptions.
                    </p>
                  )}
                </div>
                {s.openInputs ? (
                  <button
                    type="button"
                    onClick={() => open(s)}
                    aria-label={`Open the scenario ${s.author.contactId === ownContactId ? "you" : s.author.name} shared, in place of your working scenario`}
                    className="border-line-strong min-h-10 rounded-full border bg-white px-4 text-[14px] font-medium hover:border-black focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:ring-offset-2 focus-visible:outline-none"
                  >
                    Open in the lab
                  </button>
                ) : (
                  <span className="text-fg-low text-[13px]">No longer opens with today&rsquo;s model</span>
                )}
              </li>
            ))}
          </ul>
        )}
        {shared && shared.length > 0 && (
          <p className="text-fg-low mt-3 text-[13px]">Opening one replaces your working scenario; the shared copy stays as it is.</p>
        )}
      </section>
    </div>
  );
}
