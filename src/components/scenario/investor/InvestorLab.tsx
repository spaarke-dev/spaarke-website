"use client";

import { useMemo, useState, type ReactNode } from "react";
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
  ViewIntro,
  ViewMenu,
  type LabStatus,
} from "../chrome";
import { downloadJson } from "../format";
import { InvestorResults, type InvestorReference } from "./Results";
import { allInvestorFields, INVESTOR_VIEW_IDS, investorCopy, investorViews, type InvestorViewId } from "./views";

/**
 * The investor scenario lab (investor-v4), a controlled component (contract
 * C4). The host owns the assumptions: it passes the working copy as `value`
 * and the approved set as `baseline`, and saves what `onChange` returns.
 * Nothing here stores, sends or logs assumptions; downloads stay in the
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
  /** Reference staffing and indirect lines for the central budget view. Hidden when absent. */
  reference?: InvestorReference;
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
  reference,
}: InvestorLabProps) {
  const shown = useMemo(() => {
    const ids = allowed ?? [...INVESTOR_VIEW_IDS];
    return ids.map((id) => investorViews.find((v) => v.id === id)).filter((v) => v !== undefined);
  }, [allowed]);
  const nav = [...shown.map((v) => ({ id: v.id, title: v.title })), ...extraViews.map((v) => ({ id: v.id, title: v.title }))];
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

  return (
    <div data-tone="light" className="bg-bg text-fg rounded-3xl p-4 md:p-6">
      {/* The model menu, presets and the actions */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <ViewMenu items={nav} active={active} onSelect={select} label={investorCopy.model} />
        {!readOnly && presets && presets.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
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
        <div className="flex flex-wrap gap-2 sm:ml-auto">
          <button
            type="button"
            disabled={error !== ""}
            title="Download this scenario as a file"
            onClick={() => downloadJson("investor-scenario.json", snapshot("investor", INVESTOR_ENGINE_VERSION, a))}
            className={action}
          >
            Download
          </button>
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
        </div>
      </div>
      {disclosureText && (
        <div className="mt-4">
          <Disclosure>{disclosureText}</Disclosure>
        </div>
      )}

      {extra ? (
        <>
          <ViewIntro title={extra.title} description={extra.description} info={<StatusInfo status={status} />} />
          <div className="mt-6">{extra.content}</div>
        </>
      ) : builtIn ? (
        <>
          <ViewIntro title={builtIn.title} description={builtIn.description} info={<StatusInfo status={status} />} />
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
              info={
                <>
                  <span className="block">{investorCopy.shared}</span>
                  <span className="text-fg-mid mt-2 block">{investorCopy.footer}</span>
                </>
              }
            />
            <div className="grid min-w-0 gap-2">
              <ReportFrame title={builtIn.title} version={INVESTOR_ENGINE_VERSION} notes={notes}>
                {error ? <ErrorAlert message={error} hint={investorCopy.invalid} /> : <InvestorResults view={builtIn.id} a={a} reference={reference} />}
              </ReportFrame>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
