/**
 * Copy for the legal fee calculator (/tools/legal-fee-calculator).
 *
 * `page`, `providerDescriptions`, `sections`, `flags`, `notes` and `cta` are
 * the build brief's own words: do not reword them here. `labels` was written
 * for the build and is listed in its pull request.
 *
 * Guardrails (build brief, "Rules for this page"):
 *  - These are fees law firms charge clients, never Spaarke's own fees. No
 *    link to Managed Operations pricing or to /services/estimate.
 *  - The rate check is commercial. It never says "reasonable fee", "compliant"
 *    or "ethical".
 *  - Nothing calls the defaults benchmarks or averages.
 */
import type { ByAudience } from "@/components/services/audience-types";
import type { FeeMethod, Flag } from "@/lib/fee-calculator/engine";

export const page: { title: string; headline: ByAudience<string>; intro: ByAudience<string> } = {
  title: "Legal fee calculator",
  headline: {
    firm: "What should your firm charge when technology does more of the work?",
    corporate: "What should you pay when technology does more of the work?",
  },
  intro: {
    firm: "Compare a traditional firm, a tech-led firm and an AI-native firm on the same matter. See the fee, the cost behind it and the margin that remains.",
    corporate:
      "Compare a traditional firm, a tech-led firm and an AI-native firm on the same matter. See the fee, what it pays for and whether the hourly rate is supported.",
  },
};

/** By provider id. A provider added in the configuration shows without a description. */
export const providerDescriptions: Record<string, string> = {
  traditional: "Attorneys do the work and usually bill by the hour.",
  techLed: "The same kind of firm, with technology doing more of the work and attorneys reviewing it.",
  aiNative: "A firm built around AI processes, with attorneys supervising.",
};

export const sections = {
  charge: "What each provider would charge",
  goes: "Where the fee goes",
  hours: "Attorney hours and technology",
  rate: "Is the hourly rate supported?",
  made: "How the numbers were made",
  savings: "Where the savings go",
  inHouse: "What in-house would cost",
};

export const flags: Record<Flag, string> = {
  cappedAtValue:
    "The value of this work is below the capability being applied. The fee is limited to value. Consider a smaller scope or a lighter service.",
  fixedBelowCost: "The fixed part of the fee does not cover the cost to deliver.",
  losesMoney: "At least one provider would lose money at this fee.",
  referenceFromCost: "No market price is available, so the starting price is cost plus a target margin.",
  noComparable: "No comparable service is available. Value is measured against the client's position today.",
  costNotEstimated: "Cost has not been estimated for at least one provider.",
};

export const notes = {
  illustrative: "Illustrative estimate based on representative assumptions, not a forecast.",
  footer:
    "This tool is for general information. It is not legal, financial or pricing advice, and it does not decide whether a fee is reasonable under professional conduct rules. Figures describe fees a law firm might charge its client. They are not Spaarke's fees.",
  boundary: "The MSO does not practice law, share in your legal fees, or direct legal judgment.",
};

export const cta = { label: "Start a conversation", href: "/contact" };

export const labels = {
  matter: "Your matter",
  matterType: "Matter type",
  complexity: "Complexity",
  volume: "Matters like this a year",
  optional: "If you know them",
  optionalHint: "Leave a field blank to use the estimate shown in it.",
  facts: {
    currentFee: "Current fee or quote, $",
    quotedRate: "Quoted hourly rate, $",
    quotedHours: "Quoted hours",
    knownExtraValue: "Extra value of a better result, $",
    resultAchievedPct: "Result achieved against target, %",
  },
  invalidRequired: "Enter a number, zero or more.",
  invalidOptional: "Enter a number above zero, or leave this blank.",
  invalidResult: "Enter a number, zero or more, or leave this blank.",
  parts: { people: "People", technology: "Technology", risk: "Risk", margin: "Margin" },
  loss: "Loss",
  notOffered: "Not offered for this matter type",
  feeBasis: {
    hourly: "Billed by the hour",
    list: "Fixed price from a price list",
    model: "Priced on capability and value",
    notOffered: "",
  } satisfies Record<FeeMethod, string>,
  knownFee: "The fee you entered",
  rows: {
    hours: "Attorney hours",
    hourlyTotal: "Fee if billed by the hour",
    cost: "Cost to deliver",
    technologyShare: "Technology share of cost",
    feePerHour: "Fee per attorney hour",
    profitPerHour: "Profit per attorney hour",
    annualFee: "Annual fees",
    annualInHouse: "Annual fees, or in-house cost",
  },
  marginLowered: (from: string, to: string) => `Margin lowered from ${from} to ${to}`,
  marginSlider: "Lower the margin",
  marginSliderFor: (name: string) => `${name}: margin`,
  marginStart: "Move left to pass savings to the client.",
  marginPassed: (amount: string, start: string) => `The client pays ${amount} less than the starting fee of ${start}.`,
  sharing: {
    costsMore: "This matter costs no less to deliver than at the traditional firm.",
    firmKeepsAll: (saved: string) => `The work costs ${saved} less to deliver, but the client pays no less. The firm keeps the saving as margin.`,
    shared: (saved: string, client: string, firm: string) => `The work costs ${saved} less to deliver. The client gets ${client} of that, and the firm keeps ${firm} as extra margin.`,
    clientGetsAll: (saved: string, client: string) => `The work costs ${saved} less to deliver. The client gets all of that and pays ${client} less.`,
  },
  capExplained: (name: string, alternative: string, share: string) =>
    `The ${name} fee starts at the price of the client's alternative, ${alternative}, plus ${share} for a better result.`,
  capNoValue: "No value was entered, so a better result adds nothing to the fee. Enter a value to see its effect.",
  comparison: "Comparison table",
  inHouse: {
    name: "In-house",
    description: "A legal department that uses technology and its own attorneys, and can send part of the work out.",
    basis: { firm: "The client's own cost, with no fee", corporate: "Your own cost, with no fee" } as ByAudience<string>,
    outside: "Outside counsel",
    noFee: "No fee",
    cheaper: (amount: string, firm: string) => `This is ${amount} less than the ${firm} fee.`,
    dearer: (amount: string, firm: string) => `This is ${amount} more than the ${firm} fee.`,
    same: (firm: string) => `This is the same as the ${firm} fee.`,
    made: "In-house: hours and cost",
    assumptions: "In-house assumptions",
    assumptionsHint: "Starting figures are placeholders. Replace them with your department's own.",
    fields: {
      senior: "Senior lawyer cost per hour, $",
      mid: "Lawyer cost per hour, $",
      junior: "Junior or paralegal cost per hour, $",
      assistiveAiPerHour: "AI tools per attorney hour, $",
      hoursPct: "Hours, % of the tech-led firm's",
      technologyPct: "Technology cost, % of the tech-led firm's",
      riskPct: "Risk cost, % of the tech-led firm's",
      outsideCounselPct: "Sent to outside counsel, %",
    },
    invalid: (max: string) => `Enter a number from 0 to ${max}.`,
  },
  measure: "Measure",
  noRate: "No hourly rate",
  none: "None",
  rateExplained: (subject: string) =>
    `This is a commercial comparison. It takes the ${subject} firm's price for this matter, on capability and on value, and divides it by each provider's attorney hours.`,
  rateSupports: (range: string, rate: string) => `The work supports ${range} an hour. The hourly rate used here is ${rate}.`,
  rateRange: (low: string, high: string) => (low === high ? low : `${low} to ${high}`),
  rateNone: (names: string) => `Not compared, because there is no hourly rate or no fee: ${names}.`,
  rateStatus: {
    supported: "Supported",
    above: (n: string) => `Above by ${n}`,
    times: (n: string) => `${n} times the supported rate`,
  },
  modelMade: (name: string) => `How the ${name} fee was made`,
  providerMade: (name: string) => `${name}: hours, cost and fee`,
  copyLink: "Copy a link",
  copied: "Link copied. It holds the numbers you entered.",
  copyFailed: "The link could not be copied. Select it here:",
  linkField: "Link to this matter",
  linkInvalid: "That link does not match the current matter types, so it was not opened.",
  reset: "Reset",
  resetDone: "Reset to the saved example.",
  updated: "Results updated.",
  views: { nav: "Calculator views", dashboard: "Dashboard", calculator: "Calculator" },
  dashboard: {
    openHint: "Select a matter type to open it in the calculator.",
    open: (type: string) => `Open ${type} in the calculator`,
    filters: "Matter types and volumes",
    filtersState: (shown: number, all: number, volume: string) => `${shown} of ${all} matter types, ${volume} matters a year`,
    volumeFor: (type: string) => `${type}: matters a year`,
    volumeHint: "The number beside each type is matters a year.",
    resetDone: "Reset to the published figures.",
    noTypes: "No matter type is selected. Select at least one above to see results.",
    totals: "All matters, one year",
    based: (volume: string) => `Based on ${volume} matters a year.`,
    excluded: (types: string) => `Not in these totals, because at least one provider does not offer the work: ${types}.`,
    tiles: { fee: "Annual fees", hours: "Annual attorney hours", technology: "Technology share of cost", profit: "Profit per attorney hour" },
    against: (name: string, value: string) => `${name}: ${value}`,
    change: { lower: (n: string) => `${n} lower`, higher: (n: string) => `${n} higher`, same: "No change", points: (n: string) => `${n} points` },
    inHouseTotals: (cost: string, hours: string) => `In-house, the same matters would cost ${cost} a year, with ${hours} hours from the department's own attorneys.`,
    charge: (baseline: string) => `The ${baseline} fee is set to 100 for each matter type, so large and small matters can be compared. The amount beside each bar is the fee for one matter. For in-house, it is the cost.`,
    noBaselineFee: (baseline: string) => `No ${baseline} fee to compare`,
    goes: "Each bar is the whole fee, split into what it pays for. An in-house matter has no margin, but part of the work can go to outside counsel.",
    hours: (baseline: string) => `Hours are a percentage of the ${baseline} firm's hours for the same matter. In-house counts the department's own hours, not those of its outside counsel.`,
    hoursOf: (baseline: string) => `Hours, % of ${baseline}`,
    technologyOf: "Technology, % of cost",
    noBaselineHours: "Not compared",
    rate: (baseline: string, subject: string) => `The rate the work supports is the ${subject} firm's price for the matter divided by attorney hours. It is compared with the ${baseline} firm's hourly total. This is a commercial comparison.`,
    rateColumns: {
      hourlyTotal: (baseline: string) => `${baseline} hourly total`,
      supported: (name: string) => `Rate supported, ${name} hours`,
      status: "Status",
    },
    notCompared: "Not compared",
    summary: "All matter types and providers",
    summaryHint: "Figures are for one matter. Select a column heading to sort.",
    columns: { type: "Matter type", provider: "Provider", hours: "Attorney hours", cost: "Cost", fee: "Fee", margin: "Margin", technology: "Technology share" },
    asTable: "Show as a table",
    tableOf: (chart: string) => `${chart}: table`,
    amountAndIndex: (amount: string, index: string) => `${amount} (${index})`,
  },
};
