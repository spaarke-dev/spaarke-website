import type { CapabilityKey, FeeMethod, Level, MatterType, Provider } from "./engine";

/** Names for the configuration's fields, shared by the admin forms, the list of changes and the messages. */
export const LEVEL_LABELS: Record<Level, string> = { senior: "Senior lawyer", mid: "Lawyer", junior: "Junior or paralegal" };
export const CAPABILITY_LABELS: Record<CapabilityKey, string> = { expertise: "Expertise", knowledge: "Knowledge", success: "Success record", technology: "Technology" };
export const ROLE_LABELS: Record<Provider["role"], string> = {
  baseline: "Baseline (today's fee)",
  subject: "Subject (the fee being worked out)",
  competitor: "Competitor",
};
export const METHOD_LABELS: Record<FeeMethod, string> = { hourly: "Hours × billing rate", list: "Price list", model: "Capability and value", notOffered: "Not offered" };
export const TERM_LABELS: Record<MatterType["terms"]["method"], string> = { combined: "Capability and value combined", value: "Value only", capability: "Capability only" };
export const LINEAR_LABELS = {
  hours: "Attorney hours",
  tokensThousands: "AI tokens, thousands",
  platformUnits: "Platform units",
  risk: "Risk, $",
  listPrice: "Price list, $",
} as const;

const PARTS: Record<string, string> = {
  ...LEVEL_LABELS,
  ...CAPABILITY_LABELS,
  ...LINEAR_LABELS,
  name: "Name",
  shortName: "Short name",
  label: "Name",
  factor: "Factor",
  description: "Description",
  order: "Order",
  active: "Active",
  role: "Role",
  billingRates: "Billing rate per hour, $",
  costRates: "Cost per hour, $",
  assistiveAiPerHour: "Assistive AI per attorney hour, $",
  tokenPricePerMillion: "Price per million tokens, $",
  platform: "Platform",
  annualSpend: "Annual spend, $",
  serviceSharePct: "Share used in service delivery, %",
  unitsPerYear: "Units delivered a year",
  valueLabel: "Label for the value field",
  sizeMeasures: "Size measure",
  example: "Saved example",
  sizes: "Size",
  complexityId: "Complexity",
  volumePerYear: "Matters a year",
  referenceSource: "Reference price comes from",
  referencePrice: "Reference price, $",
  targetMarginPct: "Target margin, %",
  alternative: "Client's next best alternative",
  kind: "Kind",
  providerId: "Provider",
  otherProviderPrice: "Another provider's price, $",
  value: "Value",
  gainPct: "Gain, %",
  lossAvoidedPct: "Loss avoided, %",
  timePct: "Time saved, %",
  certaintyPct: "Certainty, %",
  attributionPct: "Attribution, %",
  confidencePct: "Confidence, %",
  sharePct: "Firm's share, %",
  taper: "Taper",
  enabled: "On",
  startsAt: "Starts at, $",
  exponent: "Exponent",
  terms: "Pricing",
  method: "Method",
  valueParticipationPct: "Value participation, %",
  atRiskPct: "Share at risk, %",
  capabilityWeights: "Capability weight, %",
  feeMethod: "Fee method",
  mix: "Lawyer mix, %",
  capability: "Capability score",
  valueDeliveredPct: "Value delivered, %",
  fixed: "fixed",
  perSize: "per size measure",
  pctOfValue: "% of value",
  hoursPct: "Hours, % of the subject provider's",
  technologyPct: "Technology cost, % of the subject provider's",
  riskPct: "Risk cost, % of the subject provider's",
  outsideCounselPct: "Sent to outside counsel, %",
};

/** "hours.fixed" reads "Attorney hours: fixed". */
export function fieldLabel(path: string): string {
  const [dotted, ...detail] = path.split(": ");
  const parts = dotted.split(".").map((part) => {
    const [, key, n] = /^(.*?)( \d+)?$/.exec(part)!;
    return `${PARTS[key] ?? key}${n ?? ""}`;
  });
  return [...parts, ...detail].join(": ");
}
export const partLabel = (key: string): string => PARTS[key] ?? key;
