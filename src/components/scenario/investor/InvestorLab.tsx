"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { INVESTOR_ENGINE_VERSION, INVESTOR_INTEGER_KEYS, validate, type InvestorInputs } from "@/lib/scenario/investor";
import { INVESTOR_V5_ENGINE_VERSION, INVESTOR_V5_INTEGER_KEYS, validate as validateV5 } from "@/lib/scenario/investor-v5";
import type { InvestorV5Inputs } from "@/lib/scenario/commercial/types";
import { snapshot, type Snapshot } from "@/lib/scenario/types";
import {
  AssumptionsPanel,
  AssumptionsTable,
  Disclosure,
  ErrorAlert,
  humanize,
  labGrid,
  pill,
  pillAccent,
  pillOff,
  RECONCILE_NOTE,
  ReportFrame,
  StatusInfo,
  usePanelState,
  ViewTitleMenu,
  type LabStatus,
  type PdfChoice,
  type PrintAnalysisChoice,
  type PrintPage,
} from "../chrome";
import { InvestorResults, type InvestorReference } from "./Results";
import { InvestorResultsV5 } from "./ResultsV5";
import { Walkthrough } from "./Walkthrough";
import { AboutScenarioLab } from "@/components/engagement/AboutScenarioLab";
import { BuilderPage } from "../builder/BuilderPage";
import { ScenarioBuilder } from "../builder/ScenarioBuilder";
import { builderStorageKey, hasSavedBuilder } from "../builder/builder-state";
import { saveNamedScenario } from "../builder/save-scenario";
import type { BuilderAudience } from "@/lib/scenario/builder";
import { axisChoices, inferSelection, NO_SELECTION, type AxisChoice } from "./shell-state";
import type { AxisSet, Selection } from "@/lib/scenario/axis-options";
import { allInvestorFields, INVESTOR_VIEW_IDS, investorCopy, investorViews, LAB_GROUPS, type InvestorViewId } from "./views";
import { allInvestorFieldsV5, investorViewsV5 } from "./views-v5";
import type { LabRelease } from "@/lib/reports/release-identity";

/**
 * The investor scenario lab, a controlled component (contract C4), in two
 * editions on one set of chrome: investor-v4 (the default) and investor-v5,
 * the commercial-v2 model (BP-02, `edition="v5"`). The edition picks the
 * engine, the views and the results; everything else is shared. The host owns the assumptions: it passes the working copy as `value`
 * and the approved set as `baseline`, and saves what `onChange` returns.
 * Nothing here stores, sends or logs assumptions; the PDF is made in the
 * browser. Which views show is the host's choice (`views`); there is no UI to
 * choose them. Staff-only views, such as the dilution illustration, arrive
 * through `extraViews` and are never part of this module.
 */

/** A view the host adds, rendered whole in place of the assumptions and results. */
export type ExtraView = { id: string; title: string; description: string; content: ReactNode };

export type InvestorPreset = { id: string; label: string; inputs: Partial<InvestorInputs> };
export type InvestorPresetV5 = { id: string; label: string; inputs: Partial<InvestorV5Inputs> };

/** The engine-specific props: investor-v4 unless `edition` is "v5". */
type EditionProps =
  | {
      edition?: "v4";
      value: InvestorInputs;
      baseline: InvestorInputs;
      onChange: (next: InvestorInputs) => void;
      onShareRequest?: (s: Snapshot<InvestorInputs>) => void;
      presets?: InvestorPreset[];
    }
  | {
      edition: "v5";
      value: InvestorV5Inputs;
      baseline: InvestorV5Inputs;
      onChange: (next: InvestorV5Inputs) => void;
      onShareRequest?: (s: Snapshot<InvestorV5Inputs>) => void;
      presets?: InvestorPresetV5[];
    };

type Values = Record<string, number>;

const EDITIONS = {
  v4: {
    version: INVESTOR_ENGINE_VERSION,
    validate: (a: Values) => validate(a as InvestorInputs),
    views: investorViews,
    fields: allInvestorFields,
    integer: INVESTOR_INTEGER_KEYS as readonly string[],
    walkthrough: true,
  },
  v5: {
    version: INVESTOR_V5_ENGINE_VERSION,
    validate: (a: Values) => validateV5(a as unknown as InvestorV5Inputs),
    views: investorViewsV5,
    fields: allInvestorFieldsV5,
    integer: INVESTOR_V5_INTEGER_KEYS as readonly string[],
    // The v5 walkthrough (walkthrough-steps-v5.ts, BP-02 FR-81).
    walkthrough: true,
  },
} as const;

export type InvestorLabProps = EditionProps & {
  /** An (i) note beside each view's title while the approved set is "unreconciled". */
  status: LabStatus;
  /** Shown when the activation case is phased; a generic line shows if the case is phased and this is absent. */
  disclosure?: string;
  /** Host-only allow-list, in display order. Defaults to every view. */
  views?: InvestorViewId[];
  /** Staff-only views, e.g. the dilution illustration in the admin preview. */
  extraViews?: ExtraView[];
  readOnly?: boolean;
  /** Controlled view, for links from the assistant (contract C5). */
  view?: string;
  onViewChange?: (id: string) => void;
  /** The preset the value was opened on (e.g. the set's default), shown as selected until an assumption changes. */
  initialPreset?: string;
  /** Show the presets as buttons above the assumptions. Off where a Presets menu holds them. */
  presetPills?: boolean;
  /** Reference staffing and indirect lines for the central budget view. Hidden when absent. */
  reference?: InvestorReference;
  /** Open the guided walkthrough (FR-44) when the lab loads, e.g. from Overview. */
  startGuided?: boolean;
  /**
   * Whether the Scenario Builder (the v4 Wizard) is shown at all: false when
   * an admin hides it for the campaign or the engagement (features.ts). Default true.
   */
  builder?: boolean;
  /**
   * The host's scenario menus (Presets, Save). When given, the lab's actions
   * move into one row above the model menu, in Ralph's order (2026-12-13):
   * Wizard, Presets, Reset, each the same width, with Save at the far right.
   * Share is then the host's own (in its shared scenarios section).
   */
  menus?: ReactNode;
  /** The end of the action row: the host's save state (Save itself sits after it). */
  rowEnd?: ReactNode;
  /** The start of the action row, before Wizard: the host's baseline selectors (Ralph's UAT, 2026-12-13). */
  rowStart?: ReactNode;
  /**
   * The page title, on the action row's left with the actions right-justified
   * (Ralph's UAT, 2026-12-14). The row is held at the top while the reports scroll.
   */
  rowTitle?: ReactNode;
  /** The host's About panel (its toggle sits in rowTitle); shown above the Builder too. */
  aboutPanel?: ReactNode;
  /** The activation disclosure is shown by the host (the report's (i)), not under the models. */
  disclosureElsewhere?: boolean;
  /**
   * Between the action row and the model menu: the host's scenario bar,
   * report selector and report (BP-03 task 034). The models below are the
   * report's evidence, chosen through `views`.
   */
  beforeViews?: ReactNode;
  /** v5: the investor release (task 063). Its pinned exhibits print the release's identity while the inputs are the released snapshot's. */
  released?: LabRelease;
  /**
   * v5: the scenario bar (BP-03 task 042). The Wizard starts from these
   * selections and, on Use, hands its own back through `onSelection` before
   * the inputs, so the bar shows what the Wizard built. Without it the Wizard
   * reads the set's presets as business scenarios and keeps its selections.
   */
  axes?: {
    set: AxisSet;
    choices: AxisChoice[];
    selection: Selection;
    onSelection: (next: Selection) => void;
    /** Offer the investment case in the Wizard (only once R6 is released, decision M10). */
    showInvestment?: boolean;
  };
  /**
   * v5: Print Analysis (BP-03 task 050), offered in the PDF menu beside its
   * existing choices. The host stores the scenario as a snapshot and opens
   * the analysis built from it (task 051).
   */
  printAnalysis?: PrintAnalysisChoice;
  /** v5: who uses the Scenario Builder. Investors never see R6 (decision M6). Default "investor". */
  audience?: BuilderAudience;
  /** v5: the program the Scenario Builder saves its draft for, so a reload resumes it. Without it nothing is saved. */
  builderProgram?: string;
  /** v5: the scenario's name on the Builder's exhibits. */
  scenarioLabel?: string;
};

/** One width for every action in the row, so it reads as one set (Ralph, 2026-12-13). */
/** The activation disclosure: the set's own, or the phased-activation note when services phase in over more than a month. */
export function labDisclosure(activationRamp: number, disclosure?: string): string | undefined {
  return (
    disclosure ??
    (activationRamp > 1
      ? `This scenario phases services in over ${activationRamp} months after each launch, rather than activating them in full at launch. Figures will differ from materials that assumed immediate activation.`
      : undefined)
  );
}

export const LAB_ACTION =
  "inline-flex min-h-9 w-full items-center justify-center gap-1.5 rounded-full border px-3 text-[13px] sm:w-[6.5rem] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50";
export const LAB_ACTION_OFF = "border-line-strong bg-white text-fg hover:border-black";
export const LAB_ACTION_PRIMARY = "border-[#4060DC] bg-[#4060DC] text-white hover:border-[#3550c4] hover:bg-[#3550c4]";

export function InvestorLab(props: InvestorLabProps) {
  const {
  status,
  disclosure,
  views: allowed,
  extraViews = [],
  readOnly = false,
  view: controlledView,
  onViewChange,
  presetPills = true,
  initialPreset,
  reference,
  startGuided = false,
  builder: builderShown = true,
  menus,
  rowEnd,
  rowStart,
  rowTitle,
  aboutPanel,
  disclosureElsewhere = false,
  beforeViews,
  released,
  axes,
  printAnalysis,
  audience = "investor",
  builderProgram,
  scenarioLabel,
  } = props;
  const ed = EDITIONS[props.edition ?? "v4"];
  // The Builder (or the v4 Wizard) when this edition has one and the workspace shows it.
  const walkthrough = ed.walkthrough && builderShown;
  // The two editions share the chrome; values are read by key, and each edition's engine checks its own.
  const a = props.value as unknown as Values;
  const baseline = props.baseline as unknown as Values;
  const onChange = props.onChange as unknown as (next: Values) => void;
  const onShareRequest = props.onShareRequest as ((s: Snapshot<Values>) => void) | undefined;
  const presets = props.presets as { id: string; label: string; inputs: Partial<Values> }[] | undefined;
  const isInteger = (key: string) => ed.integer.includes(key);
  const [guided, setGuided] = useState(startGuided && !readOnly && walkthrough);
  // The toolbar is held at the top while the reports scroll; the report's title row rests under it,
  // so the toolbar's height is kept in --lab-bar-h on its zone (Ralph's UAT, 2026-12-13).
  const bar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = bar.current;
    const zone = el?.parentElement;
    if (!el || !zone) return;
    const set = () => zone.style.setProperty("--lab-bar-h", `${el.offsetHeight}px`);
    set();
    const ro = new ResizeObserver(set);
    ro.observe(el);
    return () => ro.disconnect();
  }, [guided]);
  // v5: the Scenario Builder (task 111) over the host's scenario bar, or over the set's presets read as business scenarios.
  const v5 = props.edition === "v5";
  const showInvestment = axes?.showInvestment ?? false;
  const builderAxes = useMemo(() => {
    if (!v5) return undefined;
    if (axes) return { set: axes.set, choices: axes.choices, selection: axes.selection };
    const set = { inputs: baseline, presets } as unknown as AxisSet;
    return { set, choices: axisChoices(set, audience === "staff" ? "staff" : "investor"), selection: inferSelection(set, a, NO_SELECTION, audience === "staff" ? "staff" : "investor") };
    // The Builder reads these once, when it opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v5, axes, guided]);
  // A Builder draft saved for this program reopens the Builder only on a reload while building (the address
  // still carries ?builder=1). The nav's Scenario Lab always opens the lab itself (Ralph, 2026-12-16).
  useEffect(() => {
    const building = new URL(window.location.href).searchParams.get("builder") === "1";
    if (v5 && !readOnly && walkthrough && builderProgram && building && hasSavedBuilder(builderStorageKey(builderProgram))) setGuided(true);
  }, [v5, readOnly, walkthrough, builderProgram]);
  const lab = useRef<HTMLDivElement | null>(null);
  const endGuide = () => {
    setGuided(false);
    // Opened from Overview's link: drop "?guide=1" so a reload opens the lab itself.
    const url = new URL(window.location.href);
    if (url.searchParams.has("guide")) {
      url.searchParams.delete("guide");
      window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
    }
    lab.current?.scrollIntoView({ block: "start" });
  };
  const shown = useMemo(() => {
    const ids = allowed ?? [...INVESTOR_VIEW_IDS];
    return ids.map((id) => (ed.views as readonly { id: string; title: string; description: string; group: keyof typeof LAB_GROUPS; fields: (typeof allInvestorFields)[number][] | (typeof allInvestorFieldsV5)[number][] }[]).find((v) => v.id === id)).filter((v) => v !== undefined);
  }, [allowed, ed]);
  const nav = [
    ...shown.map((v) => ({ id: v.id, title: v.title, description: v.description, group: LAB_GROUPS[v.group] })),
    ...extraViews.map((v) => ({ id: v.id, title: v.title, description: v.description, group: { title: "Staff only" } })),
  ];
  const [localView, setLocalView] = useState<string>(nav[0]?.id ?? "");
  const requested = controlledView ?? localView;
  const active = nav.some((v) => v.id === requested) ? requested : (nav[0]?.id ?? "");
  const select = (id: string) => {
    setLocalView(id);
    onViewChange?.(id);
  };
  const [preset, setPreset] = useState<string | null>(initialPreset ?? null);
  const [panel] = usePanelState();

  const error = useMemo(() => {
    try {
      ed.validate(a);
      return "";
    } catch (e) {
      return humanize(e instanceof Error ? e.message : "Invalid assumptions", ed.fields);
    }
  }, [a, ed]);

  const set = (patch: Partial<Values>) => {
    onChange({ ...a, ...patch } as Values);
    setPreset(null);
  };
  const results = (id: string) =>
    props.edition === "v5" ? (
      <InvestorResultsV5 view={id as InvestorViewId} a={props.value} reference={reference} onPatch={readOnly ? undefined : set} released={released} />
    ) : (
      <InvestorResults view={id as InvestorViewId} a={props.value} reference={reference} />
    );
  const disclosureText = labDisclosure(a.activationRamp, disclosure);

  const builtIn = shown.find((v) => v.id === active);
  const extra = extraViews.find((v) => v.id === active);

  // The same width for each action, so the row reads as one set.
  const action = `${pill} ${pillOff} inline-flex w-[6.75rem] items-center justify-center px-3`;
  const notes = [...(status === "unreconciled" ? [`Not yet reconciled. ${RECONCILE_NOTE}`] : []), investorCopy.footer];
  const current = builtIn ?? extra;

  // The PDF's pages: this model or every model, each followed by its assumptions when asked for.
  const pdfPages = (c: PdfChoice): PrintPage[] =>
    (c.all ? shown : builtIn ? [builtIn] : []).flatMap((v) => [
      { key: v.id, title: v.title, body: results(v.id) },
      ...(c.assumptions
        ? [{ key: `${v.id}-assumptions`, title: `${v.title}: assumptions`, body: <AssumptionsTable fields={v.fields} value={(k) => a[k]} /> }]
        : []),
    ]);

  // v5: the Scenario Builder in the lab's own layout (Ralph's review, 2026-12-14): the title row and
  // toolbar stay, "Builder" takes the report title's place, and the Builder runs below it.
  const builder =
    guided && v5 ? (
      <BuilderPage onBack={endGuide}>
        <ScenarioBuilder
          baseline={props.baseline as InvestorV5Inputs}
          presets={props.presets as { id: string; label: string; inputs: Partial<InvestorV5Inputs> }[] | undefined}
          current={props.value as InvestorV5Inputs}
          axes={builderAxes}
          showInvestment={showInvestment}
          audience={audience}
          program={builderProgram}
          scenarioLabel={scenarioLabel}
          versionLine={ed.version}
          onUse={(next, selection) => {
            // The selections first, so the bar and the save that follows the change carry them.
            if (selection && axes) axes.onSelection(selection);
            onChange(next as unknown as Values);
            setPreset(null);
            endGuide();
          }}
          onPrint={printAnalysis && !readOnly ? (next, selection) => printAnalysis.onPrint("standard", { inputs: next, selection }) : undefined}
          // Save Scenario (addendum v02): an investor's named scenarios, the lab's "Your scenarios".
          onSave={audience !== "staff" && !readOnly && builderProgram ? (next, name) => saveNamedScenario("investor-v5", name, next) : undefined}
          // Share from the Builder's report tools: the host's own share, as the lab's (Ralph, 2026-12-16).
          onShare={onShareRequest && !readOnly ? (next) => onShareRequest(snapshot("investor", ed.version, next as unknown as Values)) : undefined}
          generating={printAnalysis?.busy}
          onClose={endGuide}
          // The investor lab's own "About Scenario Lab" above the walkthrough menu, as on the reports.
          lead={aboutPanel ? <div className="-mt-2 mb-4">{aboutPanel}</div> : rowTitle ? <div className="-mt-2 mb-4"><AboutScenarioLab /></div> : undefined}
        />
      </BuilderPage>
    ) : null;

  return (
    <div ref={lab} data-tone="light" className="bg-bg text-fg scroll-mt-24 rounded-3xl p-4 md:p-6">
      {guided && !v5 ? (
        <Walkthrough
          baseline={baseline}
          presets={presets}
          current={a}
          onUse={(next) => {
            onChange(next);
            setPreset(null);
            endGuide();
          }}
          onClose={endGuide}
        />
      ) : (
      <>
      {/* Two zones, each with a header held at the top while it scrolls: the toolbar with the reports, then the model views. */}
      <div data-lab-zone="reports">
      {menus && !readOnly && (
        <div ref={bar} className={`relative mb-5 md:sticky md:top-[var(--site-h,88px)] md:z-30 md:-mx-6 md:-mt-3 md:bg-bg md:px-6 md:py-3 ${rowTitle ? "flex flex-wrap items-center justify-between gap-x-6 gap-y-3" : ""}`}>
        {rowTitle && <div className="min-w-0 print:block">{rowTitle}</div>}
        <div
          role="toolbar"
          aria-label="Scenario actions"
          // While the Builder is open, the case menu (or any toolbar control but Builder) returns to the reports (Ralph's review, 2026-12-14).
          onClickCapture={
            builder
              ? (e) => {
                  if ((e.target as HTMLElement).closest("[data-builder-open]")) return;
                  e.preventDefault();
                  e.stopPropagation();
                  endGuide();
                }
              : undefined
          }
          className={`relative grid grid-cols-3 gap-2 sm:flex sm:flex-wrap sm:items-center print:hidden ${rowTitle ? "w-full sm:w-auto sm:justify-end" : ""}`}>
          {rowStart && <div className="col-span-3 flex flex-wrap items-center gap-2 sm:contents">{rowStart}</div>}
          {/* Beside the title, the save line sits left of the buttons, ahead of the case menu (Ralph, 2026-12-16). */}
          {rowEnd && rowTitle && <div className="order-last col-span-3 flex items-center gap-3 sm:order-first sm:mr-1">{rowEnd}</div>}
          {walkthrough && (
            <button
              type="button"
              title="Build a scenario step by step, with each assumption explained"
              onClick={() => setGuided(true)}
              data-builder-open=""
              aria-pressed={v5 ? Boolean(builder) : undefined}
              className={`${LAB_ACTION} ${LAB_ACTION_OFF}`}
            >
              {v5 ? "Builder" : "Wizard"}
            </button>
          )}
          {menus}
          {/* Share is in the host's "Shared in your workspace" section, and Reset is an icon in its
              Presets menu (Ralph's UAT, 2026-12-13). */}
          {rowEnd && !rowTitle && <div className="col-span-3 flex items-center gap-3 sm:order-[90] sm:ml-auto">{rowEnd}</div>}
        </div>
        </div>
      )}
      {builder ?? beforeViews}
      </div>
      {!builder && (
      <div data-lab-zone="models">
      {current && (
        <div className="md:sticky md:top-[var(--site-h,88px)] md:z-30 md:-mx-6 md:bg-bg md:px-6 md:py-3">
        <ViewTitleMenu
          items={nav}
          active={active}
          onSelect={select}
          description={current.description}
          actions={
            menus && !readOnly ? (
              <StatusInfo status={status} />
            ) : (
            <>
              {!readOnly && walkthrough && (
                <button
                  type="button"
                  title="Build a scenario step by step, with each assumption explained"
                  onClick={() => setGuided(true)}
                  className={`${pill} ${pillAccent} px-4`}
                >
                  {v5 ? "Scenario Builder" : "Guided walkthrough"}
                </button>
              )}
              {onShareRequest && !readOnly && (
                <button
                  type="button"
                  disabled={error !== ""}
                  title="Share this scenario with colleagues in your workspace"
                  onClick={() => onShareRequest(snapshot("investor", ed.version, a))}
                  className={action}
                >
                  Share
                </button>
              )}
              {!readOnly && (
                <button
                  type="button"
                  title="Put every assumption back to its starting value"
                  onClick={() => {
                    onChange({ ...baseline });
                    setPreset(null);
                  }}
                  className={action}
                >
                  {investorCopy.resetAll}
                </button>
              )}
              <StatusInfo status={status} />
            </>
            )
          }
        />
        </div>
      )}
      {!readOnly && presetPills && presets && presets.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="text-fg-mid mr-1 text-[13px] font-medium">{investorCopy.presets}</span>
          {presets.map((p) => (
            <button
              key={p.id}
              type="button"
              aria-pressed={preset === p.id}
              onClick={() => {
                onChange({ ...baseline, ...p.inputs } as Values);
                setPreset(p.id);
              }}
              className={`${pill} ${preset === p.id ? pillAccent : pillOff}`}
            >
              {p.label}
            </button>
          ))}
        </div>
      )}
      {disclosureText && !disclosureElsewhere && (
        <div className="mt-4">
          <Disclosure>{disclosureText}</Disclosure>
        </div>
      )}

      {extra ? (
        <div className="mt-6">{extra.content}</div>
      ) : builtIn ? (
        <div className={labGrid(panel)}>
          <AssumptionsPanel
            key={builtIn.id}
            title={investorCopy.assumptions}
            fields={builtIn.fields}
            value={(key) => a[key]}
            integer={isInteger}
            readOnly={readOnly}
            onChange={(key, n) => set({ [key]: n })}
            onReset={() => set(Object.fromEntries(builtIn.fields.map((fl) => [fl.key, baseline[fl.key]])))}
            resetLabel={investorCopy.resetVisible}
          />
          <div className="grid min-w-0 gap-2">
            <ReportFrame
              title={builtIn.title}
              version={ed.version}
              notes={notes}
              pages={error ? undefined : pdfPages}
              analysis={!error && !readOnly && props.edition === "v5" ? printAnalysis : undefined}
            >
              {error ? <ErrorAlert message={error} hint={investorCopy.invalid} /> : results(builtIn.id)}
            </ReportFrame>
          </div>
        </div>
      ) : null}
      </div>
      )}
      </>
      )}
    </div>
  );
}
