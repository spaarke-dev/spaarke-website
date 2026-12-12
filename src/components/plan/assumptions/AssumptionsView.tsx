"use client";

import Link from "next/link";
import { useId, useMemo, useState } from "react";
import { applyEdits, changedPaths, getAt, missingForApproval, parseNumber, same } from "@/lib/plan/edit";
import { OPENING_TOLERANCE_K, openingGap } from "@/lib/plan/validate";
import { isCommercial, type OpeningBalances, type PlanInputs, type Seed } from "@/lib/plan/types";
import { card } from "@/components/scenario/parts";
import { pill, pillOff, pillOn } from "@/components/scenario/chrome";
import { assumptionGroups, groupPaths, type FieldDef, type GroupDef } from "./groups";
import { FeeBridgePanel } from "./FeeBridgePanel";

/**
 * The Assumptions view (BP-01 FR-61, U2; FR-51). Every input in its group,
 * with where its value came from and whether it changed against the parent
 * version. An edit is refused beside the field when the plan's validator
 * refuses it; opening balances are entered as a set and applied once they
 * balance. Edits stay in the browser until Save draft.
 */

export type AssumptionsContext = {
  /** The inputs as last saved. */
  saved: PlanInputs;
  /** The version this one was saved over; null for version 1. */
  parent: { version: number; inputs: PlanInputs } | null;
  /** Version 1, as seeded. */
  origin: PlanInputs;
  seedKind: Seed["kind"];
  version: number;
  readOnly: boolean;
  /** The locked reference, when there is one and this is not it. */
  referenceHref: string | null;
};

const SEED_SOURCE: Record<Seed["kind"], string> = { reference: "Reference", "assumption-set": "Approved set", plan: "Copied plan" };

const fmt = (v: unknown): string => {
  if (v === undefined || v === null) return "Not set";
  if (typeof v === "boolean") return v ? "Yes" : "No";
  if (typeof v === "number") return v.toLocaleString("en-US", { maximumFractionDigits: 6 });
  if (Array.isArray(v)) return v.length ? v.join(", ") : "None";
  return String(v);
};

const display = (f: FieldDef, v: unknown): string => (f.kind === "select" ? (f.options?.find((o) => o.value === v)?.label ?? fmt(v)) : fmt(v));

const inputClass =
  "w-full max-w-[180px] rounded-md border bg-white px-2 py-1.5 text-[14px] tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5078DC] disabled:bg-[#f6f6f4] disabled:text-fg-mid";

export function AssumptionsView({ inputs, context, onChange }: { inputs: PlanInputs; context: AssumptionsContext; onChange: (next: PlanInputs) => void }) {
  const groups = useMemo(() => assumptionGroups(inputs), [inputs]);
  const base = context.parent?.inputs ?? context.saved;
  const [changesOnly, setChangesOnly] = useState(false);
  const [groupError, setGroupError] = useState<Record<string, string>>({});
  const required = missingForApproval(inputs);
  const requiredPaths = new Set<string>(required.map((r) => r.path));
  const changedCount = groups.reduce((n, g) => n + changedPaths(groupPaths(g), inputs, base).length, 0);
  const unsavedCount = groups.reduce((n, g) => n + changedPaths(groupPaths(g), inputs, context.saved).length, 0);

  const reset = (g: GroupDef) => {
    if (!window.confirm(`Reset ${g.title.toLowerCase()} to ${context.parent ? `version ${context.parent.version}` : "the saved values"}?`)) return;
    const paths = (g.resetPaths ?? groupPaths(g)).filter((p) => !same(getAt(inputs, p), getAt(base, p)) && (getAt(base, p) !== undefined || p === "openingBalances"));
    const result = applyEdits(
      inputs,
      paths.map((p) => [p, structuredClone(getAt(base, p))]),
    );
    if (result.ok) {
      onChange(result.inputs);
      setGroupError((e) => ({ ...e, [g.id]: "" }));
    } else setGroupError((e) => ({ ...e, [g.id]: `Reset refused: ${result.error}` }));
  };

  return (
    <div className="space-y-5">
      {required.length > 0 ? (
        <div role="status" className="rounded-lg border border-[#e6c891] bg-[#fdf7ec] px-4 py-3 text-[14px]">
          <p className="font-medium">Required before this plan can be approved</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-5">
            {required.map((r) => (
              <li key={r.path}>
                <a className="underline" href={`#field-${r.anchor}`}>
                  {r.message}
                </a>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-fg-mid" aria-live="polite">
          {changedCount === 0 ? "No changes" : `${changedCount} ${changedCount === 1 ? "change" : "changes"}`} against {context.parent ? `version ${context.parent.version}` : "the saved plan"}
          {unsavedCount > 0 && context.parent ? `, ${unsavedCount} not saved` : ""}.
          {context.readOnly ? " Read-only." : ""}
        </p>
        <div className="flex flex-wrap items-center gap-3">
          {context.referenceHref ? (
            <Link href={context.referenceHref} className="text-sm underline">
              View the locked reference (read-only)
            </Link>
          ) : null}
          <button type="button" aria-pressed={changesOnly} className={`${pill} ${changesOnly ? pillOn : pillOff} min-h-9 px-3.5 text-[13px]`} onClick={() => setChangesOnly((v) => !v)}>
            View changes
          </button>
        </div>
      </div>

      {groups.map((g) => {
        const changed = new Set(changedPaths(groupPaths(g), inputs, base));
        const fields = changesOnly ? g.fields.filter((f) => changed.has(f.path)) : g.fields;
        if (changesOnly && fields.length === 0) return null;
        return (
          <section key={g.id} className={`${card} min-w-0 p-4 md:p-5`} aria-labelledby={`group-${g.id}`}>
            <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 id={`group-${g.id}`} className="text-[15px] font-medium">
                  {g.title}
                </h3>
                <p className="mt-0.5 text-[13px] text-fg-mid">{g.description}</p>
              </div>
              <button type="button" className={`${pill} ${pillOff} min-h-9 px-3.5 text-[13px]`} disabled={context.readOnly || changed.size === 0} onClick={() => reset(g)}>
                Reset group
              </button>
            </div>
            {groupError[g.id] ? (
              <p role="alert" className="mb-2 text-[13px] text-[#8b2525]">
                {groupError[g.id]}
              </p>
            ) : null}
            {g.panel === "fee-bridge" && isCommercial(inputs) && !changesOnly ? <FeeBridgePanel inputs={inputs} /> : null}
            <GroupTable group={g} fields={fields} inputs={inputs} base={base} context={context} changed={changed} requiredPaths={requiredPaths} changesOnly={changesOnly} onChange={onChange} />
            {g.empty && !changesOnly ? <p className="mt-2 text-[13px] text-fg-mid">{g.empty}</p> : null}
          </section>
        );
      })}
      {changesOnly && changedCount === 0 ? <p className="rounded-lg border border-dashed border-line-strong px-4 py-8 text-center text-sm text-fg-mid">Nothing has changed.</p> : null}
    </div>
  );
}

function GroupTable({
  group,
  fields,
  inputs,
  base,
  context,
  changed,
  requiredPaths,
  changesOnly,
  onChange,
}: {
  group: GroupDef;
  fields: FieldDef[];
  inputs: PlanInputs;
  base: PlanInputs;
  context: AssumptionsContext;
  changed: Set<string>;
  requiredPaths: Set<string>;
  changesOnly: boolean;
  onChange: (next: PlanInputs) => void;
}) {
  const plain = fields.filter((f) => !f.batch);
  const batch = fields.filter((f) => f.batch);
  return (
    <div className="-mx-1 overflow-x-auto px-1">
      <table className="w-full min-w-[620px] text-[14px]">
        <thead>
          <tr className="border-b border-line text-left text-[12px] uppercase tracking-wide text-fg-mid">
            <th scope="col" className="py-2 pr-3 font-medium">
              Assumption
            </th>
            <th scope="col" className="py-2 pr-3 font-medium">
              Value
            </th>
            {changesOnly ? (
              <th scope="col" className="py-2 pr-3 font-medium">
                {context.parent ? `Version ${context.parent.version}` : "Saved"}
              </th>
            ) : null}
            <th scope="col" className="py-2 pr-3 font-medium">
              Source
            </th>
            <th scope="col" className="py-2 font-medium">
              Status
            </th>
          </tr>
        </thead>
        <tbody>
          {plain.map((f) => (
            <FieldRow
              key={f.path}
              field={f}
              inputs={inputs}
              base={base}
              context={context}
              changed={changed.has(f.path)}
              required={requiredPaths.has(f.path)}
              changesOnly={changesOnly}
              onChange={onChange}
            />
          ))}
        </tbody>
        {batch.length > 0 ? (
          <OpeningBalancesRows
            key={JSON.stringify(inputs.openingBalances)}
            fields={batch}
            inputs={inputs}
            base={base}
            context={context}
            changed={changed}
            required={requiredPaths.has("openingBalances")}
            changesOnly={changesOnly}
            onChange={onChange}
            groupId={group.id}
          />
        ) : null}
      </table>
    </div>
  );
}

function StatusCell({ unsaved, changed, required, version, flag }: { unsaved: boolean; changed: boolean; required: boolean; version: number; flag?: React.ReactNode }) {
  return (
    <td className="py-2 align-top text-[13px]">
      {required ? <span className="font-medium text-[#8b2525]">Required for approval</span> : unsaved ? <span className="font-medium text-[#8a5a12]">Edited, not saved</span> : changed ? <span className="text-[#2f4fa3]">Changed in version {version}</span> : <span className="text-fg-mid">Unchanged</span>}
      {flag}
    </td>
  );
}

/**
 * Commercial mode: a material input can be flagged illustrative, a figure
 * still to be confirmed. Any flag blocks approval until it is cleared.
 */
function IllustrativeFlag({ path, label, inputs, readOnly, onChange }: { path: string; label: string; inputs: PlanInputs; readOnly: boolean; onChange: (next: PlanInputs) => void }) {
  if (!isCommercial(inputs)) return null;
  const flagged = inputs.illustrative.includes(path);
  const toggle = () => {
    const next = flagged ? inputs.illustrative.filter((p) => p !== path) : [...inputs.illustrative, path];
    const result = applyEdits(inputs, [["illustrative", next]]);
    if (result.ok) onChange(result.inputs);
  };
  return (
    <span className="mt-1 block">
      {flagged ? <span className="mr-2 font-medium text-[#8b2525]">Illustrative: blocks approval</span> : null}
      {readOnly ? null : (
        <button type="button" className="text-[12px] underline" aria-pressed={flagged} aria-label={`${flagged ? "Confirm" : "Flag as illustrative"}: ${label}`} onClick={toggle}>
          {flagged ? "Mark confirmed" : "Flag illustrative"}
        </button>
      )}
    </span>
  );
}

function sourceOf(path: string, inputs: PlanInputs, context: AssumptionsContext): string {
  const v = getAt(inputs, path);
  return v !== undefined && same(v, getAt(context.origin, path)) ? SEED_SOURCE[context.seedKind] : "This plan";
}

function FieldRow({
  field: f,
  inputs,
  base,
  context,
  changed,
  required,
  changesOnly,
  onChange,
}: {
  field: FieldDef;
  inputs: PlanInputs;
  base: PlanInputs;
  context: AssumptionsContext;
  changed: boolean;
  required: boolean;
  changesOnly: boolean;
  onChange: (next: PlanInputs) => void;
}) {
  const id = useId();
  const value = getAt(inputs, f.path);
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const unsaved = !same(value, getAt(context.saved, f.path));
  const disabled = context.readOnly || f.derived === true;

  const commit = (v: unknown) => {
    const result = applyEdits(inputs, f.edits ? f.edits(v, inputs) : [[f.path, v]]);
    if (result.ok) {
      setError(null);
      setDraft(null);
      onChange(result.inputs);
    } else setError(result.error);
  };
  const commitText = (text: string) => {
    if (f.kind === "month-list") {
      const parts = text.split(",").map((t) => t.trim()).filter(Boolean);
      const months = parts.map((t) => parseNumber(t));
      if (months.some((m) => m === null)) return setError("Enter months as numbers separated by commas");
      return commit(months);
    }
    const n = parseNumber(text);
    if (n === null) return setError("Enter a number");
    if (n === value) {
      setDraft(null);
      setError(null);
      return;
    }
    commit(n);
  };

  const describedBy = [error ? `${id}-err` : null, f.hint ? `${id}-hint` : null].filter(Boolean).join(" ") || undefined;
  let control: React.ReactNode;
  if (f.kind === "boolean") {
    control = <input id={id} type="checkbox" className="h-4 w-4 accent-[#3d63c4]" checked={value === true} disabled={disabled} aria-describedby={describedBy} aria-invalid={error ? true : undefined} onChange={(e) => commit(e.currentTarget.checked)} />;
  } else if (f.kind === "select") {
    control = (
      <select id={id} className={`${inputClass} border-line-strong`} value={String(value)} disabled={disabled} aria-describedby={describedBy} aria-invalid={error ? true : undefined} onChange={(e) => commit(e.currentTarget.value)}>
        {f.options?.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    );
  } else if (f.kind === "fiscal-month") {
    control = (
      <input
        id={id}
        type="month"
        className={`${inputClass} ${error ? "border-[#b23b3b]" : "border-line-strong"}`}
        value={typeof value === "string" ? value : ""}
        disabled={disabled}
        aria-describedby={describedBy}
        aria-invalid={error ? true : undefined}
        onChange={(e) => commit(e.currentTarget.value === "" ? null : e.currentTarget.value)}
      />
    );
  } else {
    const shown = f.kind === "month-list" ? (Array.isArray(value) ? value.join(", ") : "") : typeof value === "number" ? String(value) : "";
    control = (
      <input
        id={id}
        type="text"
        inputMode={f.kind === "month-list" ? "text" : "decimal"}
        className={`${inputClass} ${error ? "border-[#b23b3b]" : "border-line-strong"}`}
        value={draft ?? shown}
        disabled={disabled}
        aria-describedby={describedBy}
        aria-invalid={error ? true : undefined}
        onChange={(e) => setDraft(e.currentTarget.value)}
        onBlur={(e) => draft !== null && commitText(e.currentTarget.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") commitText(e.currentTarget.value);
          if (e.key === "Escape") {
            setDraft(null);
            setError(null);
          }
        }}
      />
    );
  }

  return (
    <tr id={`field-${f.path}`} className="scroll-mt-24 border-b border-line last:border-0">
      <th scope="row" className="py-2 pr-3 text-left align-top font-normal">
        <label htmlFor={id}>{f.label}</label>
        {f.hint ? (
          <span id={`${id}-hint`} className="block text-[12px] text-fg-mid">
            {f.hint}
          </span>
        ) : null}
      </th>
      <td className="py-2 pr-3 align-top">
        <div className="flex items-center gap-2">
          {control}
          {f.unit && f.unit !== "month" ? <span className="text-[13px] text-fg-mid">{f.unit}</span> : null}
        </div>
        {error ? (
          <p id={`${id}-err`} role="alert" className="mt-1 max-w-[260px] text-[12px] text-[#8b2525]">
            {error}. Not applied.
          </p>
        ) : null}
      </td>
      {changesOnly ? <td className="py-2 pr-3 align-top tabular-nums text-fg-mid">{display(f, getAt(base, f.path))}</td> : null}
      <td className="py-2 pr-3 align-top text-[13px] text-fg-mid">{sourceOf(f.path, inputs, context)}</td>
      <StatusCell
        unsaved={unsaved}
        changed={changed}
        required={required}
        version={context.version}
        flag={f.material ? <IllustrativeFlag path={f.path} label={f.label} inputs={inputs} readOnly={context.readOnly} onChange={onChange} /> : null}
      />
    </tr>
  );
}

/**
 * Opening balances are entered as a set: assets must equal liabilities plus
 * equity, so one value at a time would always be refused. The draft shows
 * the gap and applies once the validator accepts the whole set.
 */
function OpeningBalancesRows({
  fields,
  inputs,
  base,
  context,
  changed,
  required,
  changesOnly,
  onChange,
  groupId,
}: {
  fields: FieldDef[];
  inputs: PlanInputs;
  base: PlanInputs;
  context: AssumptionsContext;
  changed: Set<string>;
  required: boolean;
  changesOnly: boolean;
  onChange: (next: PlanInputs) => void;
  groupId: string;
}) {
  const key = (f: FieldDef) => f.path.split(".")[1] as keyof OpeningBalances;
  const current = inputs.openingBalances;
  const [draft, setDraft] = useState<Record<string, string>>(() => Object.fromEntries(fields.map((f) => [key(f), current ? String(current[key(f)]) : ""])));
  const [error, setError] = useState<string | null>(null);
  const parsed = Object.fromEntries(fields.map((f) => [key(f), parseNumber(draft[key(f)] ?? "")])) as Record<keyof OpeningBalances, number | null>;
  const complete = Object.values(parsed).every((v) => v !== null);
  const dirty = fields.some((f) => (current ? parsed[key(f)] !== current[key(f)] : draft[key(f)] !== ""));
  const gap = complete ? openingGap(parsed as OpeningBalances) : null;
  const cols = changesOnly ? 5 : 4;

  const apply = () => {
    if (!complete) return setError("Enter every opening balance");
    const result = applyEdits(inputs, [["openingBalances", parsed]]);
    if (result.ok) {
      setError(null);
      onChange(result.inputs);
    } else setError(result.error);
  };

  return (
    <tbody aria-labelledby={`${groupId}-opening`}>
      <tr>
        <th id={`${groupId}-opening`} scope="rowgroup" colSpan={cols} className="pb-1 pt-4 text-left text-[13px] font-medium">
          Opening balances, USD K {current === null ? <span className="font-normal text-fg-mid">(not entered yet)</span> : null}
        </th>
      </tr>
      {fields.map((f) => {
        const k = key(f);
        const id = `${groupId}-ob-${k}`;
        const value = current ? current[k] : undefined;
        return (
          <tr key={f.path} id={`field-${f.path}`} className="scroll-mt-24 border-b border-line">
            <th scope="row" className="py-2 pr-3 text-left align-top font-normal">
              <label htmlFor={id}>{f.label}</label>
              {f.hint ? <span className="block text-[12px] text-fg-mid">{f.hint}</span> : null}
            </th>
            <td className="py-2 pr-3 align-top">
              <div className="flex items-center gap-2">
                <input
                  id={id}
                  type="text"
                  inputMode="decimal"
                  className={`${inputClass} ${error ? "border-[#b23b3b]" : "border-line-strong"}`}
                  value={draft[k] ?? ""}
                  disabled={context.readOnly}
                  aria-invalid={error ? true : undefined}
                  aria-describedby={error ? `${groupId}-ob-err` : undefined}
                  onChange={(e) => {
                    const text = e.currentTarget.value;
                    setDraft((d) => ({ ...d, [k]: text }));
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") apply();
                  }}
                />
                <span className="text-[13px] text-fg-mid">$K</span>
              </div>
            </td>
            {changesOnly ? <td className="py-2 pr-3 align-top tabular-nums text-fg-mid">{fmt(getAt(base, f.path))}</td> : null}
            <td className="py-2 pr-3 align-top text-[13px] text-fg-mid">{sourceOf(f.path, inputs, context)}</td>
            <StatusCell unsaved={!same(value, getAt(context.saved, f.path))} changed={changed.has(f.path)} required={required} version={context.version} />
          </tr>
        );
      })}
      {!context.readOnly ? (
        <tr>
          <td colSpan={cols} className="pt-3">
            <div className="flex flex-wrap items-center gap-3">
              <button type="button" className={`${pill} ${pillOff} min-h-9 px-3.5 text-[13px]`} disabled={!dirty} onClick={apply}>
                Apply opening balances
              </button>
              {dirty ? (
                <button
                  type="button"
                  className="text-[13px] underline"
                  onClick={() => {
                    setDraft(Object.fromEntries(fields.map((f) => [key(f), current ? String(current[key(f)]) : ""])));
                    setError(null);
                  }}
                >
                  Discard
                </button>
              ) : null}
              <span className="text-[13px] text-fg-mid" aria-live="polite">
                {gap === null ? "Enter every balance; they apply together." : Math.abs(gap) <= OPENING_TOLERANCE_K ? "Balanced: assets equal liabilities plus equity." : `Assets minus liabilities and equity: ${fmt(Math.round(gap * 1000) / 1000)}`}
              </span>
            </div>
            {error ? (
              <p id={`${groupId}-ob-err`} role="alert" className="mt-1 text-[12px] text-[#8b2525]">
                {error}. Not applied.
              </p>
            ) : null}
          </td>
        </tr>
      ) : null}
    </tbody>
  );
}

/**
 * One group's fields, or some of them, as the Assumptions view shows them:
 * the Operating plan view edits the same inputs through it.
 */
export function AssumptionFields({ groupId, paths, inputs, context, onChange }: { groupId: string; paths?: string[]; inputs: PlanInputs; context: AssumptionsContext; onChange: (next: PlanInputs) => void }) {
  const group = assumptionGroups(inputs).find((g) => g.id === groupId);
  if (!group) throw new Error(`No assumption group ${groupId}`);
  const fields = paths ? group.fields.filter((f) => paths.includes(f.path)) : group.fields;
  const base = context.parent?.inputs ?? context.saved;
  const changed = new Set(changedPaths(groupPaths(group), inputs, base));
  const required = new Set<string>(missingForApproval(inputs).map((r) => r.path));
  return <GroupTable group={group} fields={fields} inputs={inputs} base={base} context={context} changed={changed} requiredPaths={required} changesOnly={false} onChange={onChange} />;
}
