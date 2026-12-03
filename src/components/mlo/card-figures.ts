/**
 * The financial card's figures, computed from the MSO value estimate model
 * (src/components/services/estimate/model.ts) for the typical firm, so the
 * card and the estimate modal always agree. Pure: no React, no DOM.
 * card-figures.test.ts checks every figure against the model.
 */
import type { CardFigures } from "@/content/mlo";
import { compute, DEFAULT_INPUTS, type EstimateInputs } from "@/components/services/estimate/model";
import { money, num, pct } from "@/components/services/estimate/format";

/** Whole millions without decimals ("$9M"), otherwise the estimate's format. */
function revenueLabel(v: number) {
  return v >= 1e6 && v % 1e6 === 0 ? `$${v / 1e6}M` : money(v);
}

export function cardFigures(inputs: EstimateInputs = DEFAULT_INPUTS): CardFigures {
  const m = compute(inputs);
  return {
    perPartner: money(m.ppp2 - m.ppp),
    annual: money(m.feeSaving),
    fiveYear: money(m.fiveYearSaving),
    partners: inputs.partners,
    attorneys: inputs.attorneys,
    revenue: revenueLabel(m.revenue),
    feeDiscount: pct(m.feeDiscount),
    glide: pct(inputs.glide, Number.isInteger(inputs.glide * 100) ? 0 : 1),
    hoursPerLawyer: num(m.hoursPerLawyerFreed),
    table: [
      { label: "opex", today: money(m.opex), mso: money(m.opex2) },
      { label: "profit", today: money(m.profit), mso: money(m.profit2) },
      { label: "margin", today: pct(m.margin), mso: pct(m.margin2) },
      { label: "ppp", today: money(m.ppp), mso: money(m.ppp2) },
    ],
  };
}
