"use client";

import { useMemo, useRef, useState, type ReactNode } from "react";
import {
  INVESTOR_ENGINE_VERSION,
  INVESTOR_INTEGER_KEYS,
  validate,
  type InvestorInputs,
  type InvestorKey,
} from "@/lib/scenario/investor";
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
  type PrintPage,
} from "../chrome";
import { InvestorResults, type InvestorReference } from "./Results";
import { Walkthrough } from "./Walkthrough";
import { allInvestorFields, INVESTOR_VIEW_IDS, investorCopy, investorViews, LAB_GROUPS, type InvestorViewId } from "./views";

/**
 * The investor scenario lab (investor-v4), a controlled component (contract
 * C4). The host owns the assumptions: it passes the working copy as `value`
 * and the approved set as `baseline`, and saves what `onChange` returns.
 * Nothing here stores, sends or logs assumptions; the PDF is made in the
 * browser. Which views show is the host's choice (`views`); there is no UI to
 * choose them. Staff-only views, such as the dilution illustration, arrive
 * through `extraViews` and are never part of this module.
 */

/** A view the host adds, rendered whole in place of the assumptions and results. */
export type ExtraView = { id: string; title: string; description: string; content: ReactNode };

export type InvestorPreset = { id: string; label: string; inputs: Partial<InvestorInputs> };

export type InvestorLabProps = {
  value: InvestorInputs;
  baseline: InvestorInputs;
  onChange: (next: InvestorInputs) => void;
  /** An (i) note beside each view's title while the approved set is "unreconciled". */
  status: LabStatus;
  /** Shown when the activation case is phased; a generic line shows if the case is phased and this is absent. */
  disclosure?: string;
  /** Host-only allow-list, in display order. Defaults to every view. */
  views?: InvestorViewId[];
  /** Staff-only views, e.g. the dilution illustration in the admin preview. */
  extraViews?: ExtraView[];
  readOnly?: boolean;
  /** Opens the host's sharing confirmation; the button is hidden when absent. */
  onShareRequest?: (s: Snapshot<InvestorInputs>) => void;
  /** Controlled view, for links from the assistant (contract C5). */
  view?: string;
  onViewChange?: (id: string) => void;
  /** Approved presets from the assumption set, applied over the baseline. Hidden when absent. */
  presets?: InvestorPreset[];
  /** Show the presets as buttons above the assumptions. Off where a Presets menu holds them. */
  presetPills?: boolean;
  /** Reference staffing and indirect lines for the central budget view. Hidden when absent. */
  reference?: InvestorReference;
  /** Open the guided walkthrough (FR-44) when the lab loads, e.g. from Overview. */
  startGuided?: boolean;
};

const isInteger = (key: string) => (INVESTOR_INTEGER_KEYS as readonly string[]).includes(key);

export function InvestorLab({
  value: a,
  baseline,
  onChange,
  status,
  disclosure,
  views: allowed,
  extraViews = [],
  readOnly = false,
  onShareRequest,
  view: controlledView,
  onViewChange,
  presets,
  presetPills = true,
  reference,
  startGuided = false,
}: InvestorLabProps) {
  const [guided, setGuided] = useState(startGuided && !readOnly);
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
    return ids.map((id) => investorViews.find((v) => v.id === id)).filter((v) => v !== undefined);
  }, [allowed]);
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
  const [preset, setPreset] = useState<string | null>(null);
  const [panel] = usePanelState();

  const error = useMemo(() => {
    try {
      validate(a);
      return "";
    } catch (e) {
      return humanize(e instanceof Error ? e.message : "Invalid assumptions", allInvestorFields);
    }
  }, [a]);

  const set = (patch: Partial<InvestorInputs>) => {
    onChange({ ...a, ...patch });
    setPreset(null);
  };

  const phased = a.activationRamp > 1;
  const disclosureText =
    disclosure ??
    (phased
      ? `This scenario phases services in over ${a.activationRamp} months after each launch, rather than activating them in full at launch. Figures will differ from materials that assumed immediate activation.`
      : undefined);

  const builtIn = shown.find((v) => v.id === active);
  const extra = extraViews.find((v) => v.id === active);

  // The same width for each action, so the row reads as one set.
  const action = `${pill} ${pillOff} inline-flex w-[6.75rem] items-center justify-center px-3`;
  const notes = [...(status === "unreconciled" ? [`Not yet reconciled. ${RECONCILE_NOTE}`] : []), investorCopy.footer];
  const current = builtIn ?? extra;

  // The PDF's pages: this model or every model, each followed by its assumptions when asked for.
  const pdfPages = (c: PdfChoice): PrintPage[] =>
    (c.all ? shown : builtIn ? [builtIn] : []).flatMap((v) => [
      { key: v.id, title: v.title, body: <InvestorResults view={v.id} a={a} reference={reference} /> },
      ...(c.assumptions
        ? [{ key: `${v.id}-assumptions`, title: `${v.title}: assumptions`, body: <AssumptionsTable fields={v.fields} value={(k) => a[k as InvestorKey]} /> }]
        : []),
    ]);

  return (
    <div ref={lab} data-tone="light" className="bg-bg text-fg scroll-mt-24 rounded-3xl p-4 md:p-6">
      {guided ? (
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
      {current && (
        <ViewTitleMenu
          items={nav}
          active={active}
          onSelect={select}
          description={current.description}
          actions={
            <>
              {!readOnly && (
                <button
                  type="button"
                  title="Build a scenario step by step, with each assumption explained"
                  onClick={() => setGuided(true)}
                  className={`${pill} ${pillAccent} px-4`}
                >
                  Guided walkthrough
                </button>
              )}
              {onShareRequest && !readOnly && (
                <button
                  type="button"
                  disabled={error !== ""}
                  title="Share this scenario with colleagues in your workspace"
                  onClick={() => onShareRequest(snapshot("investor", INVESTOR_ENGINE_VERSION, a))}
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
          }
        />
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
                onChange({ ...baseline, ...p.inputs });
                setPreset(p.id);
              }}
              className={`${pill} ${preset === p.id ? pillAccent : pillOff}`}
            >
              {p.label}
            </button>
          ))}
        </div>
      )}
      {disclosureText && (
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
            value={(key) => a[key as InvestorKey]}
            integer={isInteger}
            readOnly={readOnly}
            onChange={(key, n) => set({ [key]: n })}
            onReset={() => set(Object.fromEntries(builtIn.fields.map((fl) => [fl.key, baseline[fl.key]])))}
            resetLabel={investorCopy.resetVisible}
          />
          <div className="grid min-w-0 gap-2">
            <ReportFrame title={builtIn.title} version={INVESTOR_ENGINE_VERSION} notes={notes} pages={error ? undefined : pdfPages}>
              {error ? <ErrorAlert message={error} hint={investorCopy.invalid} /> : <InvestorResults view={builtIn.id} a={a} reference={reference} />}
            </ReportFrame>
          </div>
        </div>
      ) : null}
      </>
      )}
    </div>
  );
}
