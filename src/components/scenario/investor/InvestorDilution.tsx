"use client";

import { DILUTION_KEYS, dilution, type DilutionInputs, type DilutionKey } from "@/lib/scenario/investor-dilution";
import { AssumptionsPanel, ErrorAlert, humanize, labGrid, usePanelState } from "../chrome";
import { Metrics, Note } from "../parts";
import { pct } from "../format";
import type { ExtraView } from "./InvestorLab";

/**
 * The equity dilution illustration: Spaarke staff only (spec FR-32). Never
 * imported by an investor route; the host builds it with `dilutionView` and
 * passes it to InvestorLab's `extraViews` only in the admin preview. Its
 * inputs come from a staff-only set, not the investor assumption set.
 */

const fields = [
  { key: "investorOwnership" as DilutionKey, label: "Existing investor ownership", min: 0, max: 100, step: 1, unit: "%" },
  { key: "memberEquityPool" as DilutionKey, label: "New member issuance, as a share after issuance", min: 0, max: 100, step: 1, unit: "%" },
];

export function InvestorDilution({
  value,
  baseline,
  onChange,
  readOnly = false,
}: {
  value: DilutionInputs;
  baseline: DilutionInputs;
  onChange: (next: DilutionInputs) => void;
  readOnly?: boolean;
}) {
  const [panel] = usePanelState();
  let result: ReturnType<typeof dilution> | null = null;
  let error = "";
  try {
    result = dilution(value);
  } catch (e) {
    error = humanize(e instanceof Error ? e.message : "Invalid assumptions", fields);
  }
  return (
    <div className={labGrid(panel)}>
      <AssumptionsPanel
        title="Assumptions"
        fields={fields}
        value={(key) => value[key as DilutionKey]}
        integer={() => false}
        readOnly={readOnly}
        onChange={(key, n) => onChange({ ...value, [key]: n })}
        onReset={() => onChange(Object.fromEntries(DILUTION_KEYS.map((k) => [k, baseline[k]])) as DilutionInputs)}
        resetLabel="Reset these assumptions"
        info="Staff only. These inputs are separate from the investor assumptions and are never shown to investors."
      />
      <div className="grid min-w-0 gap-4">
        {error || !result ? (
          <ErrorAlert message={error} hint="Adjust the assumptions that conflict, or reset them." />
        ) : (
          <>
            <Metrics
              items={[
                ["Investor ownership before issuance", pct(result.before)],
                ["Investor ownership after issuance", pct(result.after)],
                ["New member issuance", pct(result.pool)],
              ]}
            />
            <Note>
              A single incremental issuance, as a share of fully diluted equity after issuance, with nothing else changing.
              It leaves out securities terms, option pools, valuation, vesting and later rounds. An internal planning
              illustration, not an approved member pool.
            </Note>
          </>
        )}
      </div>
    </div>
  );
}

/** Builds the staff-only extra view for InvestorLab. */
export function dilutionView(props: Parameters<typeof InvestorDilution>[0]): ExtraView {
  return {
    id: "dilution",
    title: "Equity dilution illustration",
    description: "A hypothetical new issuance to members and its effect on existing investor ownership. Staff only.",
    content: <InvestorDilution {...props} />,
  };
}
