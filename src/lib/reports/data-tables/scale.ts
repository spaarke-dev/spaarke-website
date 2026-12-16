/**
 * R3 Enterprise Scale: member acquisition, launches and activation by month
 * and year, the portfolio and firm mix, and central operating capacity and
 * cost. Selections of `acquisition`, `launchPlan`, `network`, `sizes`,
 * `portfolio`, `central`, `capacity` and `scale`.
 */
import { DRIVER_TEXT } from "../exhibits/scale-launch-feasibility";
import { SIZE_LABEL } from "../exhibits/firm-sizes";
import { ENGINE, ILLUSTRATIVE, INVESTOR_TABLE_AUDIENCES, MONTHS, NETWORK_UNITS, NOT_DEFINED, VERSION, YEARS, derivedPercent, row, type InvestorDataTable } from "./common";
import { launchParameters, scaleParameters } from "./params";

const STAGES = "Launched counts Firm-MSOs whose launch month falls in the period; operating counts those live; fully activated counts those at full scope after their activation ramp.";

export const scaleAcquisition: InvestorDataTable = {
  tableId: "scale.acquisition",
  version: VERSION,
  reportId: "enterprise-scale",
  title: "Member acquisition economics",
  period: "point",
  columns: () => ["Value"],
  rows: (r) => {
    const a = r.acquisition;
    // Model review 2026-12-15 (F4, F5): under signings by firm size the funnel is what the signings need, a five-year average.
    const tiers = r.launchPlan.driver === "tiers";
    return [
      row(tiers ? "Business cases needed a year, five-year average" : "Expected business cases a year", "count", [a.designed]),
      row(tiers ? "Firms signed a year, five-year average" : "Expected signed members a year", "count", [a.signed]),
      row("Allocated acquisition cost per signed member", "usd-k", [a.cac ?? NOT_DEFINED]),
      row(
        tiers ? "Annual contracted value of a year's signings, five-year average (not revenue)" : "Annual contracted value of expected signings (not revenue)",
        "usd",
        [a.contractValue],
      ),
      row(tiers ? "Signed firms going live after month 60" : "Planned launches beyond month 60", "count", [a.launchFeasibility.beyondHorizon]),
      row("Launches set by", "text", [DRIVER_TEXT[r.launchPlan.driver]]),
    ];
  },
  dependsOn: {
    outputs: ["acquisition.designed", "acquisition.signed", "acquisition.cac", "acquisition.contractValue", "acquisition.launchFeasibility.beyondHorizon", "launchPlan.driver"],
    parameters: launchParameters,
  },
  notes: [
    ILLUSTRATIVE,
    "Signings are a fractional expectation for one year; a signed agreement is neither revenue nor a launched Firm-MSO. Under signings by firm size the signings are the plan: the business cases are those the signings need at the signing rate, and a signed firm goes live after its size's onboarding time.",
    "Acquisition spend is an allocation of central cost, not an added charge. The acquisition cost per member is in US dollars thousands; the contracted value is shown in millions.",
  ],
  audiences: INVESTOR_TABLE_AUDIENCES,
  engine: ENGINE,
};

export const scaleLaunchFunnel: InvestorDataTable = {
  tableId: "scale.launch-funnel",
  version: VERSION,
  reportId: "enterprise-scale",
  title: "Planned launches against expected signings",
  period: "year",
  columns: () => YEARS,
  rows: (r) => {
    const f = r.acquisition.launchFeasibility.years;
    const need = (x: number | null | undefined) => x ?? NOT_DEFINED;
    const pipeline = [
      row("Business cases needed", "count", f.map((y) => need(y.casesNeeded))),
      row("Qualified opportunities needed", "count", f.map((y) => need(y.qualifiedNeeded))),
      row("Allocated acquisition cost per firm launched or signed", "usd-k", f.map((y) => need(y.cacInYear))),
    ];
    // Model review 2026-12-15 (F4): under signings by firm size the signings are the plan, so the table shows the pipeline they need.
    if (r.launchPlan.driver === "tiers") {
      return [row("Launches by plan year, as the driver set them", "count", r.launchPlan.launches), row("Firms signed in the year", "count", f.map((y) => y.planned)), ...pipeline];
    }
    return [
      row("Launches by plan year, as the driver set them", "count", r.launchPlan.launches),
      row("Planned launches, after the launch delay", "count", f.map((y) => y.planned)),
      row("Expected signed members", "count", f.map((y) => y.expectedSigned)),
      row("Funnel shortfall", "text", f.map((y) => (y.shortfall ? "Shortfall" : "None"))),
      ...pipeline,
    ];
  },
  dependsOn: {
    outputs: [
      "launchPlan.launches",
      "launchPlan.driver",
      "acquisition.launchFeasibility.years.planned",
      "acquisition.launchFeasibility.years.expectedSigned",
      "acquisition.launchFeasibility.years.shortfall",
      "acquisition.launchFeasibility.years.casesNeeded",
      "acquisition.launchFeasibility.years.qualifiedNeeded",
      "acquisition.launchFeasibility.years.cacInYear",
    ],
    parameters: launchParameters,
  },
  notes: [
    ILLUSTRATIVE,
    "A year with more planned launches than expected signings is a shortfall; the check never changes the launches the network model runs.",
    "The pipeline a year needs is its launches, or under signings by firm size its signings, divided by the signing rate (business cases) and then the design rate (qualified opportunities). Under signings by firm size the signings are the plan, so there is no shortfall.",
  ],
  audiences: INVESTOR_TABLE_AUDIENCES,
  engine: ENGINE,
};

export const scaleMonthlyCohorts: InvestorDataTable = {
  tableId: "scale.monthly-cohorts",
  version: VERSION,
  reportId: "enterprise-scale",
  title: "Monthly launch cohorts and activation",
  period: "month",
  columns: () => MONTHS,
  rows: (r) => [
    row("Firm-MSOs launched", "count", r.network.rows.map((m) => m.launches)),
    row("Operating Firm-MSOs", "count", r.network.rows.map((m) => m.live)),
    row("Fully activated Firm-MSOs", "count", r.network.rows.map((m) => m.fullScope)),
  ],
  dependsOn: { outputs: ["network.rows.launches", "network.rows.live", "network.rows.fullScope"], parameters: [...launchParameters, "activationRamp", "exitAfterMonths"] },
  notes: [ILLUSTRATIVE, STAGES],
  audiences: INVESTOR_TABLE_AUDIENCES,
  engine: ENGINE,
};

export const scaleAnnualActivation: InvestorDataTable = {
  tableId: "scale.annual-activation",
  version: VERSION,
  reportId: "enterprise-scale",
  title: "Launched, operating and fully activated Firm-MSOs, and exits, by year",
  period: "year",
  columns: () => YEARS,
  rows: (r) => {
    const a = r.network.annual;
    return [
      row("Firm-MSOs launched in the year", "count", a.map((y) => y.launches)),
      row("Exits in the year", "count", a.map((y) => y.exits)),
      row("Operating Firm-MSOs at year end", "count", a.map((y) => y.live), { emphasis: "total" }),
      row("Fully activated Firm-MSOs at year end", "count", a.map((y) => y.fullScope)),
    ];
  },
  dependsOn: { outputs: ["network.annual.launches", "network.annual.exits", "network.annual.live", "network.annual.fullScope"], parameters: [...launchParameters, "activationRamp", "exitAfterMonths"] },
  notes: [
    ILLUSTRATIVE,
    STAGES,
    "Exits (attrition) are the engine's launched in the year less the change in operating Firm-MSOs over the year.",
  ],
  audiences: INVESTOR_TABLE_AUDIENCES,
  engine: ENGINE,
};

export const scalePortfolioMix: InvestorDataTable = {
  tableId: "scale.portfolio-mix",
  version: VERSION,
  reportId: "enterprise-scale",
  title: "Portfolio at the end of Year 5, on steady-state economics",
  period: "point",
  columns: (r) => [...r.portfolio.rows.map((x) => x.segment), "Portfolio"],
  rows: (r) => {
    const p = r.portfolio;
    return [
      row("Firm-MSOs", "count", [...p.rows.map((x) => x.count), p.count]),
      row("Annual fee per Firm-MSO", "usd-k", [...p.rows.map((x) => x.fee), null]),
      row("Annual delivery cost per Firm-MSO", "usd-k", [...p.rows.map((x) => x.cost), null]),
      row("Annualized fees (not recognized revenue)", "usd", [...p.rows.map((x) => x.revenue), p.revenue], { emphasis: "total" }),
      row("Annual gross profit, before central cost", "usd", [...p.rows.map((x) => x.gross), p.gross]),
      row("Gross margin", "percent", [...p.rows.map((x) => x.margin), p.margin]),
      row("Share of target firms", "percent", [...p.rows.map(() => null), p.penetration ?? NOT_DEFINED]),
    ];
  },
  dependsOn: {
    outputs: ["portfolio.rows", "portfolio.count", "portfolio.revenue", "portfolio.gross", "portfolio.margin", "portfolio.penetration"],
    parameters: [
      ...launchParameters,
      "targetFirms",
      "exitAfterMonths",
      "leverMode",
      "operatingSavings",
      "capabilityPremium",
      "capabilityCostShare",
      "transformationReduction",
      "transformationMonths",
      "ongoingEfficiency",
      "pricingBasis",
      "priceAdjustment",
      "baseFee",
      "comparableBaseline",
      "costPersonnel",
      "costTechnology",
      "costOther",
      "costDecline",
      "deliveryFloor",
      "attorneys",
      "revenuePerAttorney",
      "directCostShare",
      "profitShare",
      "transferableShare",
    ],
  },
  notes: [
    ILLUSTRATIVE,
    "The Firm-MSOs operating at the end of month 60 by firm size, each at its size's fee and delivery cost at full scope in contract Year 5, after any transformation: the network's run-rate, not booked revenue. Annualized fees are not the network's recognized revenue.",
    "Fee and cost per Firm-MSO are in US dollars thousands and have no portfolio total; portfolio amounts are shown in millions.",
  ],
  audiences: INVESTOR_TABLE_AUDIENCES,
  engine: ENGINE,
};

export const scaleFirmMix: InvestorDataTable = {
  tableId: "scale.firm-mix",
  version: VERSION,
  reportId: "enterprise-scale",
  title: "Launches by firm size",
  period: "year",
  columns: () => YEARS,
  rows: (r) => {
    const s = r.sizes;
    return [
      ...(["small", "medium", "large"] as const).map((k) => row(`${SIZE_LABEL[k]} firms (${Number(s.weights[k].toFixed(2))}% of the mix)`, "count", s.launchesByYear[k])),
      row("Firm-MSOs launched", "count", r.network.annual.map((y) => y.launches), { emphasis: "total" }),
    ];
  },
  dependsOn: { outputs: ["sizes.weights", "sizes.launchesByYear", "network.annual.launches"], parameters: [...launchParameters, "mixSmall", "mixMedium", "mixLarge"] },
  notes: [ILLUSTRATIVE, "Launches by calendar year after the launch delay, as the engine assigned each cohort its size."],
  audiences: INVESTOR_TABLE_AUDIENCES,
  engine: ENGINE,
};

export const scaleCentralCapacity: InvestorDataTable = {
  tableId: "scale.central-capacity",
  version: VERSION,
  reportId: "enterprise-scale",
  title: "Central operating capacity and expenditure by year",
  period: "year",
  columns: () => YEARS,
  rows: (r) => {
    const a = r.network.annual;
    // Release 05.22: while central cost scales with revenue, only the Year 1 budget is read (the floor); the later budget
    // years are inputs the model does not use, so the table shows the cost applied and the rule, not a second schedule.
    const scales = r.centralRule === "revenueShare";
    // With capacity steps after Year 2 the later budget years are not read either: the Year 2 budget holds and the steps add to it.
    const stepped = r.centralRule === "capacity";
    return [
      ...(scales
        ? [row("Central cost rule", "text", a.map((_, i) => (i === 0 ? "Year 1 budget, the floor" : "Floor, or the central share of revenue if higher")))]
        : stepped
        ? [
            row("Central cost rule", "text", a.map((_, i) => (i === 0 ? "Year 1 budget" : i === 1 ? "Year 2 budget" : "Year 2 budget plus capacity steps"))),
            row("Central budget by plan year (Years 1 and 2 applied)", "usd", r.central.map((y, i) => (i < 2 ? y.total : NOT_DEFINED))),
          ]
        : [
            row("Central budget: direct", "usd", r.central.map((y) => y.direct)),
            row("Central budget: indirect", "usd", r.central.map((y) => y.indirect)),
            row("Central budget by plan year", "usd", r.central.map((y) => y.total), { emphasis: "subtotal" }),
          ]),
      row("Central cost applied in the network model", "usd", a.map((y) => y.central), { emphasis: "total" }),
      row("Operating Firm-MSOs at year end", "count", a.map((y) => y.live)),
      row("Central cost as a share of recognized revenue (derived)", "percent", a.map((y) => derivedPercent(y.central, y.revenue) ?? NOT_DEFINED)),
    ];
  },
  dependsOn: {
    outputs: ["central.direct", "central.indirect", "central.total", "network.annual.central", "network.annual.live", "network.annual.revenue"],
    parameters: scaleParameters,
  },
  notes: [
    ILLUSTRATIVE,
    NETWORK_UNITS,
    "The central budget is the plan by year. The cost applied in the network model equals it unless stepped capacity is on: with steps after Year 2, from month 25 each month takes the larger of the Year 2 budget and the stepped capacity cost for the operating Firm-MSOs; with steps from Year 1 and scale economies, each month takes the year's budget plus a step for each block of operating Firm-MSOs beyond the base capacity, each step costing less than the one before.",
    "Central capacity per month is applied in the network model but not output, so the steps by month are not shown.",
  ],
  audiences: INVESTOR_TABLE_AUDIENCES,
  engine: ENGINE,
};

export const scaleSteadyState: InvestorDataTable = {
  tableId: "scale.steady-state",
  version: VERSION,
  reportId: "enterprise-scale",
  title: "Central capacity at steady state",
  period: "point",
  columns: () => ["Value"],
  rows: (r) => {
    const c = r.capacity;
    const s = r.scale;
    return [
      row("Firm-MSOs at steady state", "count", [c.n]),
      row("Central capacity steps above the base capacity", "count", [c.steps]),
      row("Central cost with stepped capacity", "usd", [c.cost]),
      row("Annualized fees (not recognized revenue)", "usd", [c.revenue]),
      row("Annual gross profit, before central cost", "usd", [c.gross]),
      row("Contribution after central cost", "usd", [c.contribution], { emphasis: "total" }),
      row("Central cost as a share of annualized fees, stepped capacity", "percent", [c.share ?? NOT_DEFINED]),
      row("Central cost per Firm-MSO, fixed budget", "usd-k", [s.centralPerMso ?? NOT_DEFINED]),
      row("Revenue per central dollar, fixed budget", "multiple", [s.revenuePerCentralDollar ?? NOT_DEFINED]),
      row("Break-even Firm-MSOs, fixed budget", "count", [s.breakEven ?? NOT_DEFINED]),
    ];
  },
  dependsOn: {
    outputs: ["capacity.n", "capacity.steps", "capacity.cost", "capacity.revenue", "capacity.gross", "capacity.contribution", "capacity.share", "scale.centralPerMso", "scale.revenuePerCentralDollar", "scale.breakEven"],
    parameters: scaleParameters,
  },
  notes: [
    ILLUSTRATIVE,
    "A steady-state view at the scenario's scale size, not a year of the five-year model. Network amounts are shown in millions; the cost per Firm-MSO in thousands.",
    "Fees and delivery cost per Firm-MSO are the firm mix's, at full scope in contract Year 5, after any transformation.",
  ],
  audiences: INVESTOR_TABLE_AUDIENCES,
  engine: ENGINE,
};

export const SCALE_TABLES: InvestorDataTable[] = [
  scaleAcquisition,
  scaleLaunchFunnel,
  scaleMonthlyCohorts,
  scaleAnnualActivation,
  scalePortfolioMix,
  scaleFirmMix,
  scaleCentralCapacity,
  scaleSteadyState,
];
