"use client";

import { useMemo, useState } from "react";
import {
  calculate,
  MEMBER_ENGINE_VERSION,
  type MemberInputs,
  type MemberKey,
  type MemberOutputs,
  type ServiceKey,
} from "@/lib/scenario/member";
import { snapshot, type Audience, type Snapshot } from "@/lib/scenario/types";
import {
  AssumptionsPanel,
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
import { downloadCsv, downloadJson } from "../format";
import { MemberResults, monthlyHeaders, monthlyRaw } from "./Results";
import {
  baselineFieldsFor,
  MEMBER_INTEGER_KEYS,
  memberCopy,
  memberViews,
  selfFields,
  serviceFields,
  type MemberViewId,
} from "./views";

/**
 * The MLO scenario lab (mlo-v3), a controlled component (contract C4). The
 * audience is fixed by the engagement: the host remounts the lab to change it,
 * and there is no switch here. The host owns the assumptions (`value`,
 * `baseline`, `onChange`); nothing here stores, sends or logs them. This
 * module and everything it imports stay free of investor code.
 */

export type MemberLabProps = {
  audience: Audience;
  value: MemberInputs;
  baseline: MemberInputs;
  onChange: (next: MemberInputs) => void;
  /** A banner shows while the approved set is "unreconciled". */
  status: LabStatus;
  readOnly?: boolean;
  /** Opens the host's sharing confirmation; the button is hidden when absent. */
  onShareRequest?: (s: Snapshot<MemberInputs>) => void;
  /** Controlled view, for links from the assistant (contract C5). */
  view?: string;
  onViewChange?: (id: string) => void;
};

const isInteger = (key: string) => MEMBER_INTEGER_KEYS.includes(key);
const allLabels = [...baselineFieldsFor("law"), ...selfFields, ...serviceFields];

export function MemberLab({
  audience,
  value,
  baseline,
  onChange,
  status,
  readOnly = false,
  onShareRequest,
  view: controlledView,
  onViewChange,
}: MemberLabProps) {
  // The audience is the host's: the inputs always calculate as that audience.
  const a = useMemo<MemberInputs>(() => (value.kind === audience ? value : { ...value, kind: audience }), [value, audience]);
  const [localView, setLocalView] = useState<MemberViewId>("summary");
  const requested = controlledView ?? localView;
  const active = memberViews.find((v) => v.id === requested) ?? memberViews[0];
  const select = (id: string) => {
    setLocalView(id as MemberViewId);
    onViewChange?.(id);
  };
  const [service, setService] = useState(0);
  const sv = Math.min(service, a.services.length - 1);

  const { result, error } = useMemo((): { result: MemberOutputs | null; error: string } => {
    try {
      return { result: calculate(a), error: "" };
    } catch (e) {
      return { result: null, error: humanize(e instanceof Error ? e.message : "Invalid assumptions", allLabels) };
    }
  }, [a]);

  const change = (next: MemberInputs) => onChange({ ...next, kind: audience });
  const setTop = (key: string, n: number) => change({ ...a, [key as MemberKey]: n });
  const setService_ = (key: string, n: number) =>
    change({ ...a, services: a.services.map((x, i) => (i === sv ? { ...x, [key as ServiceKey]: n } : x)) });

  const fields =
    active.id === "summary" ? baselineFieldsFor(audience) : active.id === "alternative" ? selfFields : serviceFields;

  const reset = () => {
    if (active.id === "services") {
      const base = baseline.services[sv];
      if (base) change({ ...a, services: a.services.map((x, i) => (i === sv ? { ...base } : x)) });
      return;
    }
    change({ ...a, ...Object.fromEntries(fields.map((f) => [f.key, baseline[f.key as MemberKey]])) });
  };

  const servicePicker =
    active.id === "services" ? (
      <fieldset className="mt-4">
        <legend className="text-fg-mid text-[13px] font-medium">{memberCopy.service}</legend>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {a.services.map((x, i) => (
            <button
              key={i}
              type="button"
              aria-pressed={i === sv}
              onClick={() => setService(i)}
              className={`${pill} min-h-9 px-3 text-[13px] ${i === sv ? pillAccent : pillOff}`}
            >
              {x.name}
            </button>
          ))}
        </div>
      </fieldset>
    ) : undefined;

  const prefix = `mlo-${audience}`;
  const [panel] = usePanelState();
  const notes = [...(status === "unreconciled" ? [`Not yet reconciled. ${RECONCILE_NOTE}`] : []), memberCopy.footer];

  return (
    <div data-tone="light" className="bg-bg text-fg rounded-3xl p-4 md:p-6">
      {/* The model menu, reset, downloads and sharing */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="mr-2">
          <ViewMenu items={memberViews} active={active.id} onSelect={select} />
        </span>
        {!readOnly && (
          <button type="button" onClick={() => change({ ...baseline })} className={`${pill} ${pillOff}`}>
            {memberCopy.resetAll}
          </button>
        )}
        <button
          type="button"
          disabled={!result}
          onClick={() => downloadJson(`${prefix}-scenario.json`, snapshot("member", MEMBER_ENGINE_VERSION, a, audience))}
          className={`${pill} ${pillOff}`}
        >
          Download scenario
        </button>
        <button
          type="button"
          disabled={!result}
          onClick={() => result && downloadJson(`${prefix}-results.json`, { engineVersion: MEMBER_ENGINE_VERSION, inputs: a, ...result })}
          className={`${pill} ${pillOff}`}
        >
          Download detailed results
        </button>
        <button
          type="button"
          disabled={!result}
          onClick={() => result && downloadCsv(`${prefix}-monthly-usd-k.csv`, monthlyHeaders, monthlyRaw(result.rows))}
          className={`${pill} ${pillOff}`}
        >
          Export monthly CSV
        </button>
        {onShareRequest && !readOnly && (
          <button
            type="button"
            disabled={!result}
            onClick={() => onShareRequest(snapshot("member", MEMBER_ENGINE_VERSION, a, audience))}
            className={`${pill} ${pillOff}`}
          >
            Review sharing
          </button>
        )}
      </div>

      <ViewIntro title={active.title} description={active.description} info={<StatusInfo status={status} />} />

      <div className={labGrid(panel)}>
        <AssumptionsPanel
          key={active.id}
          title={active.id === "services" ? `${memberCopy.assumptions}: ${a.services[sv]?.name ?? ""}` : memberCopy.assumptions}
          fields={fields}
          value={(key) =>
            active.id === "services" ? a.services[sv][key as ServiceKey] : a[key as MemberKey]
          }
          integer={isInteger}
          readOnly={readOnly}
          onChange={active.id === "services" ? setService_ : setTop}
          onReset={reset}
          resetLabel={memberCopy.resetVisible}
          info={
            <>
              <span className="block">{memberCopy.shared}</span>
              <span className="text-fg-mid mt-2 block">{memberCopy.footer}</span>
            </>
          }
          header={servicePicker}
        />
        <div className="grid min-w-0 gap-2">
          <ReportFrame title={active.title} version={MEMBER_ENGINE_VERSION} notes={notes}>
            {error || !result ? <ErrorAlert message={error} hint={memberCopy.invalid} /> : <MemberResults view={active.id} a={a} r={result} service={sv} />}
          </ReportFrame>
        </div>
      </div>
    </div>
  );
}
