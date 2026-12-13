# Parameter catalog and dependency map

Prepared 2026-12-13. This is the metadata the catalog will hold, not values. Defaults, preset values, profile values and bounds that are figures live in the private assumption set (commercial-v2 NFR-52); the code holds ids, names, units, types, the owning axis, the reports affected and the validation rule. "Exists" names the current investor-v5 key; "new" needs schema 05.03.

## Entry shape

| Field | Meaning |
|---|---|
| `id` | stable key, the investor-v5 input key where one exists |
| `name`, `definition` | label and one-sentence plain-English definition (approved text) |
| `type`, `unit` | money (USD K a year or once), rate (%), count (integer), months, minutes, multiple, choice |
| `range` | min, max and step; the figures come from the set, the rule (finite, bounded, integer) from code |
| `axis` | who owns the default: `profile`, `scenario`, `investment` or `base` (the approved set only) |
| `reports` | the reports whose results move when it changes (R0 is the Executive Financial Summary) |
| `dependsOn` | inputs it is meaningful only with (for display and validation, never automatic recalculation of another input) |
| `wizardStep` | 1 to 6, or `advanced` (shown inline when expanded, never silently defaulted) |
| `source`, `approval` | where the default comes from and whether it is approved, illustrative or unresolved |
| `blocking` | true when a missing value must stop approval (capex, tax, AP, readiness cost) |

## Axes

The three axes are independent: each owns a disjoint set of inputs, so any profile combines with any scenario and any investment case. A field belongs to one axis or to the base set. Changing an axis replaces only its own fields; overrides the investor made to those fields are listed in a diff and replaced only on confirmation.

| Axis | Options | Owns |
|---|---|---|
| Firm profile | Small, Medium, Large, Custom | member and scope fields; the profile's quote components and its alternatives |
| Business scenario | Conservative, Standard, Premium, Custom (names: decision M1) | price position (target VCP), launches, ramp, delay, collection, cost improvement, delivery floor, launch expense, reserve, central budget factor, funnel |
| Investment | one approved illustrative case, Custom (decision M6) | investment amount, cap, discount, later dilution, holding period, exit multiples |

## Catalog by family

| Family | Inputs (id; new in italics) | Unit | Axis | Reports | Wizard step |
|---|---|---|---|---|---|
| Member and scope | firmRevenue, partnerProfit, partners, comparableBaseline, baselineGrowth, *retainedCost*, *variableShareBaseline*, *variableShareMlo* | money, count, rate | profile | R1, R0 | 2 |
| Commercial quote | pricingBasis, priceAdjustment (target VCP), baseFee, optionFees, includedUnits, expectedUnits, overageRate, dedicatedLoadedCost, dedicatedMarkup, dedicatedInCost, reimbursables, credits, feeEscalation | money, rate, choice | profile (components), scenario (target VCP) | R1, R2, R3, R4, R5, R0 | 2 |
| Member alternatives | avoidedInvestment, *buildUpfront*, *buildIncremental*, *transitionCost*, *newServiceRevenue*, *newServiceMargin*, *realizedMarginGain* | money, rate | profile | R1 | 2 (advanced) |
| Delivery cost | costPersonnel, costTechnology, costOther, costDecline, resourceFloor, deliveryFloor, assuranceCost | money, rate | profile (levels), scenario (decline, floor) | R2, R3, R4, R5, R0 | 3 |
| Readiness and retirement | readinessLag, retirementLag | months | scenario (decision M15) | R2, R4, R5 | 3 |
| Workflow and productivity | workflowVolume, beforeMinutes, afterMinutes, hourly, techPerUnit, realization, *productiveHours* | count, minutes, money, rate | profile | R2 | 3 (advanced) |
| Network | launches1 to launches5, activationRamp, launchDelay, *attrition* | count, months, rate | scenario | R3, R4, R5, R6, R0 | 4 |
| Funnel | qualified, designRate, signRate, acquisitionSpend | count, rate, money | scenario | R3 | 4 |
| Central cost | capacityMode, direct1, direct2, indirectShare, centralGrowth, baseCapacity, capacityIncrement, capacityCost, *centralFactor* | choice, money, rate, count | base (scenario owns the factor) | R3, R4, R5, R0 | 4 |
| Billing and collection | baseBilling, optionBilling, advanceMonths (base); collectionLag (scenario) | choice, months | base and scenario | R4, R5 | 5 |
| Funding and cash | fundingMode, seedAmount, seedMonth, openingCash, minimumLiquidity, reserve, launchExpense, otherWorkingCapital | choice, money, month, rate | base (scenario owns reserve and launch expense) | R4, R5, R6, R0 | 5 |
| Investment | *investmentAmount*, *valuationCap*, *conversionDiscount*, *laterDilution*, *holdingYears*, *exitMultiples*, *exitNetDebtOverride* | money, rate, years, multiple | investment | R6 | 5 (gated) |
| Steady-state illustrations | small, mid, large, smallFee, largeFee, smallCost, largeCost, targetFirms, incrementalOverhead, initialCapital, scaleMembers, scaleBudget | count, money | base | R2, R3 | advanced |
| Not modeled (shown, blocking) | capex, depreciation, tax, accounts payable, opening balances | n/a | none | R4, R5 | shown as "not modeled" |

## Dependency map

Reports read one calculation. The arrows are data flow through the engine, not links between inputs: no input sets another input.

```
Firm profile ──┐
Scenario ──────┼──> one scenario state ──> investor-v5 calculate() ──> report adapters ──> R0 to R6, print
Investment ────┘          (validated)          (monthly + annual)        (pure, no formulas)
```

| Engine output | Used by |
|---|---|
| fee bridge, VCP (analysis), member result | R1, R0 |
| Firm-MSO maturity, productivity ledger, assurance | R2 |
| network rows and annual totals | R3, R4, R5, R0 |
| central capacity, scale | R3, R4 |
| funnel (acquisition) | R3 feasibility check |
| funding summary, sensitivities | R5, R0 |
| investment module (new, on R4 EBITDA and R5 cash) | R6 |

Rules carried from the contract:
- Price never changes cost; a profile or scenario change that moves price leaves every cost field as it is.
- No automatic fee decline; escalation applies to committed fees only.
- VCP and the Capability Dividend are analysis, never revenue.
- Released hours are allocated once and count as savings only when spend is removed.
- A missing material value stays missing: it is flagged and blocks approval, never filled with zero.

## Engine 05.03 keys as built (tasks 020 to 024)

Each defaults to the value that reproduces 05.02; a record written for 05.02 is upgraded by filling these defaults explicitly (`upgradeTo0503`). BP-01 plans do not carry them in release 1.

| Key | Axis | Default | Note |
|---|---|---|---|
| `targetVcpMode` | profile | 0 | 1: the catalog base fee is set from the target VCP; 0: direct quote. The flat inputs are numbers only, so "not set" is this flag rather than a null. |
| `targetVcp` | scenario | 0 | Signed %; used only with `targetVcpMode` 1 in the catalog basis. |
| `exitAfterMonths` | scenario | 0 | Attrition as each cohort's months live before exit, on the kernel's stop month; 0 means no exits. Replaces the planned *attrition* rate. |
| `buildUpfront`, `buildIncremental`, `transitionCost`, `newServiceRevenue`, `newServiceMargin`, `realizedMarginGain`, `variableShareBaseline`, `variableShareMlo` | profile | 0 | Member alternatives; 0 is "not entered". Demand growth reuses `baselineGrowth`. |

New outputs: `acquisition().launchFeasibility`, `calculate().tornado` (ranked by `autoRaiseDelta`, plus a combined downside), `calculate().alternatives`, and the `cohortProfiles` option of `network()`.
