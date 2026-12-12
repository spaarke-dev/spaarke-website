"use client";

import { useMemo, useState } from "react";
import { displayValue, drillDown, SCHEDULE_NAMES, unconfirmedLines, type Drill } from "@/lib/plan/drill";
import type { PlanView } from "@/lib/plan/overview";
import { periodLabels, type Period } from "@/lib/plan/periods";
import { runSchedules } from "@/lib/plan/statements";
import { ACCOUNTS, accountsFor, type AccountId, type PlanInputs, type PlanScenario } from "@/lib/plan/types";
import { pill, pillOff, pillOn } from "@/components/scenario/chrome";
import { card } from "@/components/scenario/parts";
import { CHECK_LABELS } from "../Overview";
import { PeriodGrid, type GridRow } from "../operating/PeriodGrid";

/**
 * The Financial statements view (BP-01 FR-56, FR-61, U4): the income
 * statement, balance sheet and cash flow from the plan's result, by month,
 * quarter or year. Every line opens what is behind it: the schedule lines
 * that post to it, or the lines it is computed from. Nothing is entered by
 * hand. Unconfirmed lines are marked, and a failing check is always shown.
 */

const TABS = [
  { id: "pl", title: "Income statement" },
  { id: "bs", title: "Balance sheet" },
  { id: "cf", title: "Cash flow" },
] as const;
type Tab = (typeof TABS)[number]["id"];

const PERIODS: [Period, string][] = [
  ["month", "Monthly"],
  ["quarter", "Quarterly"],
  ["year", "Annual"],
];

const LABEL = new Map<string, string>(ACCOUNTS.map((a) => [a.id, a.label]));
const isSubtotal = (id: string) => ACCOUNTS.some((a) => a.id === id && "subtotal" in a);

export function StatementsView({ inputs, result, scenario }: { inputs: PlanInputs; result: PlanView; scenario: PlanScenario | undefined }) {
  const [tab, setTab] = useState<Tab>("pl");
  const [period, setPeriod] = useState<Period>("year");
  const [showEmpty, setShowEmpty] = useState(false);
  const [selected, setSelected] = useState<AccountId | null>(null);
  const labels = periodLabels(period, inputs.fiscalStart);
  const months = result.statements.months;
  const series = (id: AccountId) => months.map((m) => displayValue(id, m.values[id]));
  const marks = new Map(unconfirmedLines(inputs).map((u) => [u.account, u.reason]));
  const failing = result.checks.filter((c) => c.status === "fail");

  // The schedules behind the lines, run only once a line is opened.
  const run = useMemo(() => (selected ? runSchedules(inputs, scenario) : null), [selected, inputs, scenario]);
  const drill: Drill | null = run && selected ? drillDown(run, selected) : null;

  const rowFor = (id: AccountId): GridRow => {
    const reason = marks.get(id);
    return {
      id,
      label: LABEL.get(id) ?? id,
      values: series(id),
      rule: id.startsWith("bs.") ? "point" : "flow",
      total: isSubtotal(id),
      ...(reason ? { note: { text: "Unconfirmed", reason } } : {}),
    };
  };
  // Totals and unconfirmed lines always show, even at zero.
  const keep = (r: GridRow) => showEmpty || r.total || r.note !== undefined || r.values.some((v) => Math.abs(v) > 1e-9);
  const accounts = accountsFor(inputs).filter((a) => a.statement === tab);
  const direct = accounts.filter((a) => !("bridge" in a)).map((a) => rowFor(a.id)).filter(keep);
  const bridge = tab === "cf" ? accounts.filter((a) => "bridge" in a).map((a) => rowFor(a.id)).filter(keep) : [];
  const hidden = accounts.length - direct.length - bridge.length;

  const open = (id: string) => setSelected((s) => (s === id ? null : (id as AccountId)));

  return (
    <div className="space-y-4">
      {failing.length ? (
        <div role="alert" className="rounded-lg border border-[#e2a3a3] bg-[#fbeeee] px-4 py-3 text-[14px]">
          <p className="font-medium">
            {failing.length === 1 ? "A statement check fails" : `${failing.length} statement checks fail`}. Treat these figures as unreliable until {failing.length === 1 ? "it passes" : "they pass"}.
          </p>
          <ul className="mt-1 list-disc pl-5">
            {failing.map((c) => (
              <li key={c.id}>
                {CHECK_LABELS[c.id] ?? c.id}
                {c.failingMonths.length ? `, from month ${c.failingMonths[0]}` : ""}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="tablist" aria-label="Statements" className="flex flex-wrap gap-2">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              id={`st-tab-${t.id}`}
              aria-selected={tab === t.id}
              aria-controls={`st-panel-${t.id}`}
              className={`${pill} ${tab === t.id ? pillOn : pillOff} min-h-9 px-3.5 text-[13px]`}
              onClick={() => {
                setTab(t.id);
                setSelected(null);
              }}
            >
              {t.title}
            </button>
          ))}
        </div>
        <div role="radiogroup" aria-label="Show by" className="flex gap-1 rounded-full border border-line-strong p-0.5">
          {PERIODS.map(([p, label]) => (
            <button key={p} type="button" role="radio" aria-checked={period === p} className={`rounded-full px-3 py-1 text-[13px] ${period === p ? "bg-[#0a0a0a] text-white" : "text-fg hover:bg-[#f0f0ee]"}`} onClick={() => setPeriod(p)}>
              {label}
            </button>
          ))}
        </div>
      </div>

      <section role="tabpanel" id={`st-panel-${tab}`} aria-labelledby={`st-tab-${tab}`} className="min-w-0 space-y-4">
        {tab === "pl" && marks.size ? (
          <p className="rounded-lg border border-[#e6c891] bg-[#fdf7ec] px-4 py-3 text-[13px]">
            Lines marked Unconfirmed rest on inputs that are not settled ({[...marks.keys()].filter((k) => k !== "pl.netIncome").map((k) => LABEL.get(k)?.toLowerCase()).join(", ")}). Net income is not approved net income until they are resolved.
          </p>
        ) : null}
        <p className="text-[13px] text-fg-mid">
          {tab === "pl" ? "Costs are shown as deductions. " : tab === "cf" ? "Outflows are shown as negative amounts. " : "Balances at the end of each period. "}
          Select a line to see what is behind it.
        </p>
        <PeriodGrid caption={TABS.find((t) => t.id === tab)!.title} rows={direct} period={period} labels={labels} selected={selected} onSelect={open} />
        {bridge.length ? (
          <>
            <h3 className="pt-2 text-[14px] font-medium">Operating cash, indirect method</h3>
            <p className="text-[13px] text-fg-mid">Reconciles net income to cash from operations; the check above confirms the two agree.</p>
            <PeriodGrid caption="Indirect operating cash" rows={bridge} period={period} labels={labels} selected={selected} onSelect={open} />
          </>
        ) : null}
        {hidden > 0 || showEmpty ? (
          <button type="button" className="text-[13px] underline" onClick={() => setShowEmpty((v) => !v)}>
            {showEmpty ? "Hide lines with no amounts" : `Show ${hidden} ${hidden === 1 ? "line" : "lines"} with no amounts`}
          </button>
        ) : null}

        {drill ? <DrillPanel drill={drill} period={period} labels={labels} onOpen={(id) => setSelected(id)} onClose={() => setSelected(null)} reason={marks.get(drill.account)} /> : null}
      </section>
    </div>
  );
}

function DrillPanel({ drill, period, labels, onOpen, onClose, reason }: { drill: Drill; period: Period; labels: string[]; onOpen: (id: AccountId) => void; onClose: () => void; reason?: string }) {
  const title = LABEL.get(drill.account) ?? drill.account;
  return (
    <section className={`${card} min-w-0 space-y-3 p-4 md:p-5`} aria-labelledby="drill-title" aria-live="polite">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 id="drill-title" className="text-[15px] font-medium">
            Behind {title}
          </h3>
          {reason ? <p className="mt-0.5 text-[13px] text-[#8a5a12]">{reason}</p> : null}
        </div>
        <button type="button" className={`${pill} ${pillOff} min-h-9 px-3.5 text-[13px]`} onClick={onClose}>
          Close
        </button>
      </div>
      {drill.kind === "computed" ? (
        <div className="text-[14px]">
          <p>
            Calculated by the statement engine: {drill.formula.charAt(0).toLowerCase() + drill.formula.slice(1)}. It is never entered.
          </p>
          <p className="mt-2 text-[13px] text-fg-mid">From:</p>
          <ul className="mt-1 flex flex-wrap gap-2">
            {drill.parts.map((p) => (
              <li key={p}>
                <button type="button" className={`${pill} ${pillOff} min-h-8 px-3 text-[13px]`} onClick={() => onOpen(p)}>
                  {LABEL.get(p) ?? p}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : drill.lines.length === 0 ? (
        <p className="text-[14px] text-fg-mid">No schedule posts to this line in this plan.</p>
      ) : (
        <>
          <p className="text-[13px] text-fg-mid">
            Posted by {[...new Set(drill.lines.map((l) => SCHEDULE_NAMES[l.schedule]))].join(" and ")}; the lines below add up to the statement line.
          </p>
          <PeriodGrid
            caption={`Behind ${title}`}
            rows={drill.lines.map((l) => ({ id: `${l.schedule}:${l.id}`, label: `${SCHEDULE_NAMES[l.schedule]}: ${l.label}`, values: l.values, rule: drill.account.startsWith("bs.") ? "point" : "flow" }))}
            period={period}
            labels={labels}
          />
        </>
      )}
    </section>
  );
}
