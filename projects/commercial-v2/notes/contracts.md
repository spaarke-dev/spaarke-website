# Commercial model v2: contracts (task 070)

The agreed shape of the `investor-v5` engine and its providers, before any calculation is written. Every later task in Phase 5 builds to this file and to `src/lib/scenario/commercial/types.ts`. A change to either is made here first.

Sources:
- the shared financial calculation contract (revision 02);
- the sensitivity script;
- the BP-01 design revision 02.

All three are private, in `C:\code_files\spaarke-research\2026-12-commercial-v2\source\`, and none of their figures appear here.

## C1. Versions

| Name | Meaning |
|---|---|
| `investor-v4` | Frozen. Its code, sets, snapshots, tests and the BP-01 locked reference never change. |
| `investor-v5` | The new engine module, registered beside v4. |
| `commercial-v2` | The logical schema name from the package. A v5 output carries it as `schema`. |

- **Every v5 result carries a stamp:** the engine version, the schema, an input hash (SHA-256 of the canonical JSON of the inputs), the assumption set ID and its approval status. The scenario ID is added where the host has one. These are the `ResultStamp` fields.
- **Old snapshots are never recalculated silently.** A v4 snapshot opens on v4. Conversion to v5 is an explicit, logged step (task 081).
- **No silent fallbacks.** `migrate` on the v5 module accepts only v5 inputs. It never fills a missing v5 field from a v4 margin or fee; a missing field is a validation error. Conversion from v4 is a separate mapping (C4).

- **Amendment 2026-12-13 (BP-03).** The `ResultStamp` becomes the calculation identity inside the shared snapshot (BP-03 contract L2), which adds snapshot id, parent, lifecycle, axis versions and an output hash. Exhibits in the shared report library (L1) read v5 outputs; any figure an exhibit needs that the engine does not output is added here, never computed in an exhibit, a page or deck tooling.
## C2. Decisions this contract takes

1. **Two input shapes, one terms object.**
   - The investor lab keeps flat numeric inputs (`InvestorV5Inputs`). The levers, what-if previews, `mergeNumbers` and the assumption-set machinery all work on flat numbers.
   - BP-01 keeps a structured commercial section with lists (`CommercialSection`).
   - Both adapt to one normalized object, `CommercialTerms`, and the providers read only that.
2. **Two pricing bases.**
   - **Relative:** the contracted annual fee is the comparable baseline times one plus a signed price adjustment. Discount, neutral and premium are relative. It reproduces the sensitivity script.
   - **Catalogue:** the fee is the sum of its components (Managed Operating Capacity base, options, expected overage, dedicated capacity at loaded cost times one plus markup, reimbursables, less credits). The adjustment against the baseline is then derived as VCP.
   - A scenario uses one basis. The member view shows which one.
   - **Amendment 2026-12-13 (BP-03 task 021, decision M5): target VCP in the catalog basis.** With `targetVcpMode` 1, the base fee is initialized so that the quote meets `targetVcp`: base = comparable baseline × (1 + targetVcp/100) less the other bridge components (options, expected overage, dedicated capacity, reimbursables) plus credits. VCP then equals the target. With `targetVcpMode` 0 (the default) `baseFee` is a direct quote, as before. The relative basis ignores the target: its price adjustment is the price position. A target below the other components is refused, never quoted as a negative base. The engine function is `targetBaseFee` in `commercial/fees.ts`; price never changes cost.
3. **VCP and the Capability Dividend are analysis only.** They are outputs and never part of revenue. VCP's percentage is `null` when the baseline is zero.
4. **No automatic fee decline.**
   - A fee changes only through `feeEscalation`, a signed percentage applied on each contract anniversary and 0 unless set.
   - Explicit credits reduce the fee.
   - The legacy configuration (C5) keeps the v4 decline for parity only.
5. **Cost is planned, not derived from price.**
   - **Cost lines:** delivery cost is the sum of three lines, personnel, technology and other, in K per year at full scope, with a signed annual change (`costDecline`, kept from v4).
   - **Margin:** derived from revenue and cost, and `null` at zero revenue.
   - **Legacy delivery cost:** the full legacy delivery cost is treated as external (Ralph, 2026-12-10). Its technology and shared-services split is a disclosed classification, carried as `costClassificationNote` in the output.
6. **Dedicated capacity is billed once and costed once.** Its fee is `dedicatedLoadedCost × (1 + dedicatedMarkup/100)`. Its cost is added as a fourth line only when `dedicatedInCost` is 0. When it is 1, the loaded cost is already in the personnel line and is not added again.
7. **Two cost floors, kept apart.**
   - `deliveryFloor` is the v4 share of full-scope cost incurred while a cohort ramps.
   - `resourceFloor` is an absolute annual amount, the external resource cost needed to meet commitments. Cost is `max(planned, resourceFloor)`, then times the ramp factor.
   - `assuranceCost` is incremental annual cost added once, per live cohort.
8. **Readiness proxy in release 1, full assurance in release 2.**
   - `readinessLag` and `retirementLag` delay the cost change (cost age counts from the later of the two), as the script's proxy does.
   - Task 090 replaces the proxy with service-level readiness states. The keys stay for comparison.
9. **Billing per component.**
   - **Terms by component:** base and options are billed on their own term (same month, advance or arrears). Dedicated capacity is billed on the base term. Overage and reimbursables are billed in arrears.
   - **Advance invoices:** an advance invoice covers `advanceMonths` months.
   - **Credits:** they reduce the base invoice of the month they apply to.
   - **Collection:** receipts follow invoices by `collectionLag` months.
   - Same-month billing with the v4 lag reproduces v4 receipts exactly.
10. **Funding modes.**
    - `fundingMode` 0 is a fixed seed: `seedAmount` received in `seedMonth` (month 1 by default), common to every case compared.
    - `fundingMode` 1 is auto-sized: today's definition, the 24-month peak deficit plus the reserve, less opening cash, with the 60-month requirement beside it. Spec default; Ralph may change it.
    - Both modes report the auto-sized figures as a labeled comparison.
11. **No financing plugs.** Negative cash is reported as a shortfall and never filled. Sustainability is never asserted beyond month 60.
12. **Measures kept apart.** EBITDA, EBITA, operating cash flow, free cash flow and monthly cash are separate fields.
    - EBITA is EBITDA less depreciation. The investor lab has no capital expenditure, so depreciation is 0 there and BP-01 supplies its own.
    - Free cash flow is operating cash flow less capital expenditure.

## C3. Units and validation

- **Money:** USD thousands (K), except `overageRate` and the workflow unit costs, which are dollars per unit.
- **Rates:** percentage points.
- **Volumes:** weighted units per month.
- **Months:** 1 to 60.
- **Values:** every value is finite.
- **Signs:** amounts are 0 or more unless the key is listed as signed: `priceAdjustment`, `feeEscalation`, `costDecline`.
- **Bounds:**
  - `priceAdjustment` is above −100;
  - `feeEscalation` is above −100;
  - `costDecline` is below 100;
  - `dedicatedMarkup` is 0 or more.
- **Codes:**
  - `pricingBasis`, `fundingMode` and `dedicatedInCost` are 0 or 1;
  - the billing terms are 0, 1 or 2 (same month, advance, arrears);
  - `advanceMonths` is 1 to 12.
- **Unique IDs:**
  - Cost line IDs are unique. In the flat investor inputs the keys are the IDs.
  - Fee component IDs are unique.
- **Seed:** `seedMonth` is 1 to 60; `seedAmount` is 0 or more.
- **Approval:** a draft may hold illustrative inputs. Approval of a set or plan is blocked while a material input is flagged illustrative (FR-76, FR-78).

## C4. v4 to v5 input map

The conversion (task 081) applies this map once to a stored v4 scenario. It never runs implicitly.

### Kept unchanged (46)

`firmRevenue`, `partnerProfit`, `partners`, `baselineGrowth`, `costDecline`, `workflowVolume`, `beforeMinutes`, `afterMinutes`, `hourly`, `techPerUnit`, `realization`, `small`, `mid`, `large`, `smallFee`, `largeFee`, `targetFirms`, `scaleMembers`, `scaleBudget`, `incrementalOverhead`, `initialCapital`, `direct1`, `direct2`, `indirectShare`, `centralGrowth`, `launches1` to `launches5`, `qualified`, `designRate`, `signRate`, `acquisitionSpend`, `baseCapacity`, `capacityIncrement`, `capacityCost`, `capacityMode`, `activationRamp`, `launchDelay`, `deliveryFloor`, `launchExpense`, `otherWorkingCapital`, `collectionLag`, `reserve`, `openingCash`.

### Converted (6 keys)

| v4 key | v5 key(s) | Conversion |
|---|---|---|
| `transferable` | `comparableBaseline` | Same value: the normalized comparable annual member expense |
| `discount` | `priceAdjustment` | `−discount` (signed); `pricingBasis` = 0 (relative) |
| `feeDecline` | `feeEscalation` | Set to 0. The decline is not carried forward: v5 has no automatic decline. The converted scenario notes the dropped value. |
| `initialMargin` | `costPersonnel`, `costTechnology`, `costOther` | Year-one fee `F = transferable × (1 − discount/100)`; total cost `C = F × (1 − initialMargin/100)` |
| `directLaborShare` | `costPersonnel` | `F × directLaborShare/100` |
| `techShare` | `costTechnology` | `F × techShare/100` |
| (remainder) | `costOther` | `C − costPersonnel − costTechnology` (0 or more; v4 validation guarantees it) |

### Replaced by explicit cost (1 key)

| v4 key | v5 key(s) | Conversion |
|---|---|---|
| `portfolioMargin` | `smallCost`, `largeCost` | `smallFee × (1 − portfolioMargin/100)` and `largeFee × (1 − portfolioMargin/100)`. The mid-sized segment is the representative Firm-MSO, with its fee and cost lines. Portfolio, scale and capacity diagnostics use these costs, never a margin on price. |

### Coverage

Every v4 key is kept, converted or replaced. The 53 v4 keys are all accounted for: 46 kept (counting each launch key), 6 converted (`transferable`, `discount`, `feeDecline`, `initialMargin`, `directLaborShare`, `techShare`) and 1 replaced (`portfolioMargin`).

### New in v5, with conversion values

| v5 key | Meaning | Conversion value |
|---|---|---|
| `pricingBasis` | 0 relative, 1 catalogue | 0 |
| `baseFee` | MOC base, K/yr (catalogue) | `F` |
| `optionFees` | Optional capability fees, K/yr | 0 |
| `includedUnits` | Included weighted capacity, units/month | 0 |
| `expectedUnits` | Forecast accepted weighted units/month | 0 |
| `overageRate` | Dollars per weighted unit above included | 0 |
| `dedicatedLoadedCost` | Approved loaded cost of dedicated capacity, K/yr | 0 |
| `dedicatedMarkup` | Markup on dedicated capacity, % | 0 |
| `dedicatedInCost` | 1 if dedicated cost is already in `costPersonnel` | 1 |
| `reimbursables` | Gross reimbursables, K/yr | 0 |
| `credits` | Contractual credits, K/yr | 0 |
| `feeEscalation` | Signed % on each anniversary | 0 |
| `avoidedInvestment` | Member's avoided independent investment, K/yr (Capability Dividend, analytical) | 0 |
| `resourceFloor` | Absolute annual cost floor per Firm-MSO, K/yr | 0 |
| `assuranceCost` | Incremental assurance cost per live Firm-MSO, K/yr | 0 |
| `readinessLag` | Months from launch to readiness acceptance (proxy) | 0 |
| `retirementLag` | Months from launch to scheduled resource exit (proxy) | 0 |
| `baseBilling` | 0 same month, 1 advance, 2 arrears | 0 |
| `optionBilling` | As above | 0 |
| `advanceMonths` | Months covered by an advance invoice | 1 |
| `fundingMode` | 0 fixed seed, 1 auto-sized | 1 (what the v4 scenario showed) |
| `seedAmount` | Fixed seed, K | 0 (a converted scenario shows auto-sized until a seed is set) |
| `seedMonth` | Month the seed is received | 1 |
| `minimumLiquidity` | Minimum cash policy, K | 0 |

A converted scenario in legacy configuration (C5) reproduces its v4 network, funding and sensitivity results within 1e-6 K, apart from the fee decline it drops by design.

## C5. Providers and the legacy configuration

The cohort kernel (task 041) keeps its schedule handling (launch months, overrides, stop months) and asks two providers per cohort and month. A provider is a pure function of the cohort's terms and a `CohortMonthContext`:

- `month`;
- `launchMonth`;
- `monthsLive` (0 in the launch month);
- `contractYear` (`floor(monthsLive / 12)`);
- `activation`, the earned service fraction, between 0 and 1.

| Provider | Returns | v5 rule |
|---|---|---|
| `FeeProvider` | `FeeMonth`: earned base, options, overage, dedicated, reimbursables, credits, total; plus the contracted annual fee at full scope | Components × `(1 + feeEscalation/100)^contractYear`, earned × activation (overage on activated included capacity) |
| `CostProvider` | `CostMonth`: personnel, technology, other, dedicated, assurance, total | `max(planned × (1 − costDecline/100)^costYear, resourceFloor) × max(activation, deliveryFloor/100) / 12` + `assuranceCost/12`. Here `costYear = floor(max(0, monthsLive − max(readinessLag, retirementLag)) / 12)` when either lag is set, otherwise `contractYear` |

**Legacy configuration** (`legacyFeeProvider`, `legacyCostProvider`):
- **Fee:** `fee × (1 − feeDecline/100)^contractYear`, earned × activation.
- **Cost:** `fee × (1 − initialMargin/100) × (1 − costDecline/100)^contractYear / 12 × max(activation, deliveryFloor/100)`.

These are v4's formulas exactly. `network()` and the BP-01 plan engine pass them, so v4 output is unchanged. They are also the parity check (task 074): v5 code paths, given legacy providers, equal v4.

**One kernel** (task 074): `providerKernel` in `src/lib/scenario/commercial/kernel.ts` is the only cohort loop. The investor-v4 `kernel()` now builds legacy providers per cohort and delegates to it, so `network()`, `cohortMonths()` and the BP-01 plan engine run on the same loop. Their output is unchanged, verified by the 6,000-scenario guard in `cohort.test.ts`, the private v07 parity suite and the BP-01 reference tests. `legacyEquivalentTerms` builds v5 terms that reproduce a v4 scenario: the decline becomes a negative explicit escalation. It is used for parity checks only.

**Cost provider details** (task 073):
- **Resource floor:** compared with the total planned annual cost of the live lines. The shortfall is reported in `assurance` and follows the ramp like the planned lines.
- **Assurance cost:** added in full each live month, not scaled by the ramp, as in the script's proxy.
- **Fixed lines:** incurred in full from their start offset; activation lines follow `max(activation, deliveryFloor/100)`.
- **Dedicated capacity:** a dedicated cost line is reported in `dedicated`, apart from personnel.
- **Disclosure:** every v5 result carries `COST_CLASSIFICATION_NOTE`.

**Billing** (task 075, `billing.ts`):
- The fee provider reports earned amounts by component ID (`FeeMonth.byComponent`, credits negative), and billing streams follow each component's term.
- **Same month and arrears:** invoiced in the month earned. At monthly granularity they coincide, which is what the contract's arrears fixture describes: billed in month 1, collected in month 2.
- **Advance:** one invoice per block of `advanceMonths`, for what the plan earns in the block, issued the month before the block starts (month 1 at the earliest). Blocks are cut at month 60.
- **Collection:** receipts follow invoices by the cohort's lag.
- **Contract balances:** per cohort (one contract), billed less earned to date is a liability when positive and an asset when negative. Cohorts are never netted. Under the current terms no invoice lags its earnings, so contract assets stay zero; the field is kept for later terms.
- **Legacy cohorts:** they report no components and bill one same-month stream, so receipts and receivables equal v4's.

**Ordering within a month:**
1. earned revenue and cost from the providers;
2. invoices by billing term;
3. receipts by collection lag;
4. contract balances roll forward.

**Overage** (task 072):
- Demand and included capacity both follow activation. Overage per cohort is `activation × max(0, expectedUnits − includedUnits) × overageRate / 1000` K per month, so a ramping cohort does not bill overage on demand it cannot yet serve.
- It is earned only while the cohort is live.
- Expected units are a forecast of unique accepted work, net of rework and duplicates.

**Escalation** applies to the committed fees only: base, options and dedicated capacity. Overage, reimbursables and credits do not escalate.

**Contracted annual fee** is committed fees less credits. Expected variable fees (overage, reimbursables) are not contracted minimums.

**Relative basis:** the fee sits in a single base component. Catalogue components are ignored, and validation refuses a relative terms object with more than one component.

## C6. Outputs

`InvestorV5Outputs` keeps every v4 view name, so routing and the view registry do not change. The content changes as follows.

| View | v4 content | v5 content |
|---|---|---|
| member | baseline vs declining fee, savings, partner profit | Comparable baseline vs the fee bridge by year; VCP K and % (analytical); Capability Dividend (analytical); retained cost; profit before and after, per partner |
| workflow | unit cost before and after | Unchanged in release 1, labeled illustrative; the productivity ledger in release 2 |
| maturity | fee and cost both falling | One Firm-MSO: contracted fee (flat unless escalated), cost by line, derived margin, contribution |
| portfolio | segments at a common margin | Segments with explicit cost; price and capacity sensitivity, not booked revenue |
| scale | central budget over a margin | Same, with gross from explicit cost |
| central | unchanged | Unchanged |
| network | 60 months, revenue, delivery, cash | 60 months: earned revenue by component, cost by line, EBITDA, EBITA, billed, collected, receivables, contract assets and liabilities, OCF, FCF, cash under the funding mode |
| acquisition | funnel and contract value | Funnel; contract value at the v5 contracted fee; price acceptance as a sensitivity |
| capacity | stepped central cost over a margin | Same, with gross from explicit cost |
| sensitivities | raise and delta per case | Per case: fixed-seed trough, minimum cash, first breach month, gap to zero, and the auto-sized raise and its delta; all cases share the seed |
| funding (in network) | raise, raise60, after24Gap, cash24 | `FundingSummary`: mode, seed, auto-sized 24 and 60, trough month and balance, first breach, gap to zero and to the minimum liquidity, months below the minimum, first sustained positive month, cash at 24 |
| dilution | separate module | Unchanged; no fee or cash flow unless an actual financing event |

**v5 sensitivity cases:**
- premium not accepted (adjustment to 0);
- staffing and AI cost +15%;
- collection lag +1 month;
- launch delay +3 months;
- activation ramp +3 months;
- central direct budget +15%;
- launch expense +$100K.

The labels name the change, never a figure from a set. Delayed readiness is added in release 2.

## C7. BP-01 commercial section

The plan record gains an optional `commercial` section (schema version 2 of the plan record, task 083). A plan with it runs the v5 providers; a plan without it runs as today.

- `pricing`: basis, comparable baseline, signed adjustment, escalation.
- `components`: a list of `FeeComponent`, each with:
  - an `id` and kind (base, option, overage, dedicated, reimbursable, credit);
  - an annual amount or a unit rate and volumes;
  - a billing term and advance months;
  - an optional start offset.
- `costLines`: a list of `CostLine`, each with:
  - an `id` and label;
  - a classification (personnel, technology, other);
  - a driver (fixed, or scaled by activation);
  - an annual amount, an annual change, a start offset;
  - `inFee: false` always, since cost never reads price.
- `floors`: `deliveryFloor`, `resourceFloor`, `assuranceCost`, `readinessLag`, `retirementLag`.
- `funding`: mode, seed amount and month, minimum liquidity.

`toTerms(section)` and `toTermsFromInvestor(inputs)` are the two adapters to `CommercialTerms`. Duplicate component or cost IDs are refused by both.

## C7a. Managed Capability Assurance (task 090)

`src/lib/scenario/commercial/assurance.ts` holds one `ServiceAssurance` record per cohort and service, and each record carries the following:

- the planned monthly resource cost, the reduction once retired, and the required floor;
- the fallback cost, with a flag for when the planned cost already includes it;
- the parallel-run overlap cost;
- the pilot, acceptance and scheduled exit months (cohort months from launch, 1-based);
- the suspensions;
- the required and provided capacity;
- whether readiness is projected (hypothetical).

The rules:

- **Retirement:** only once readiness is accepted, an exit is scheduled and capacity is adequate.
- **Suspension:** a suspension restores the full cost for its months.
- **Floor:** the resource cost is max(planned after any retirement, floor).
- **Added cost:** fallback is added once, only when the planned cost does not already include it. Overlap runs from the pilot until retirement, never during a suspension.
- **Approval:** a capacity shortfall is an approval blocker (`assuranceBlockers`).

Task 092 brings it into the labs, the plan and the exports, in place of the release 1 readiness proxy.

## C7b. Productivity ledger (task 091)

`src/lib/scenario/commercial/productivity.ts` keeps the ledger per service and period, with these rules:

- **Hours:** baseline and actual human hours for the accepted workload, with review, rework and exception support counted in actual. Released hours are baseline minus actual hours, never below zero.
- **Allocation:** released hours are allocated once, in the order redeployed, monetized, avoided hiring, retired, with the rest unallocated. An allocation that exceeds the released hours is refused, naming the bucket.
- **Cash:** savings are the external spend actually removed against the approved counterfactual, less incremental recurring cost, with one-time cost reported apart. Each is marked projected or realized.
- **Avoided hiring:** it lowers the forecast increment only and never enters cash.
- **Analysis:** the human equivalent (released hours over one person's productive hours in the same period) and the modeled cost reduction (residual human plus AI cost against the baseline) are never cash.

- **Quality gate (task 093):** while a service quality or attorney-burden threshold is breached, `claimableSavings` withholds any positive savings claim. The hours and the modeled figures stay as analysis, and a net cost is not withheld. In the Business Planning Lab the breach is a flag in "Readiness and capacity". A plan that both flags a breach and projects savings cannot be approved.

**In the labs (task 092):** each set and plan has one delivery service derived from its readiness and retirement lags (`proxyService`), so delivery cost is unchanged. The plan adds required and provided capacity, and a shortfall blocks approval. The investor lab's workflow view is the ledger, and the plan exports carry Assurance and Productivity sheets read from `src/lib/plan/assurance.ts`.

## C8. What stays out of this contract

- The MLO lab (`mlo-v3`). BP-03 decision M19 (2026-12-13) proposes bringing it onto this contract as its own phase, before member and corporate exhibits join the shared report library.
- Per-entity accounting and the parent and local allocation diagnostic.

## C9. Defaults Ralph may change

| Question | Default | Decided in |
|---|---|---|
| VCP for investors | A labeled analytical line beside the fee bridge, never revenue | 078 |
| Auto-sized raise | 24-month peak plus reserve less opening cash, with the 60-month requirement beside it | 076 |
| Presets for investors | Premium and premium stress; staff see all four | 077 |
