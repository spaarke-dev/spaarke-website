# Draft set review (task 025)

Prepared 2026-12-13 for Ralph. No figures here: the values, their sources and the checks are in the private README beside the set.

## Where it is

- Draft set: `C:\code_files\spaarke-research\2026-12-scenario-lab-reporting\sets\investor-v5-2026-12-13-draft.json`
- Review note with every value and its source: `C:\code_files\spaarke-research\2026-12-scenario-lab-reporting\sets\README.md`
- Built from the approved investor-v5 set of 2026-12-12 and design v02, pages 9 and 10.

## What the draft contains

- Version `2026-12-13-draft`, model 05.03, status `unreconciled`, no approval date.
- Base inputs: the approved inputs unchanged, with every 05.03 key stated at its declared default (the `upgradeTo0503` rule).
- `reference`, `presets` and `defaultPreset`: unchanged from the approved set, so the current preset-based lab opens exactly as today.

### Firm profiles

| Option | Keys it sets |
|---|---|
| `small` | firmRevenue, partners, partnerProfit, comparableBaseline, costPersonnel, workflowVolume, buildUpfront, buildIncremental, transitionCost, pricingBasis (catalog), targetVcpMode, baseFee, optionFees, dedicatedLoadedCost, dedicatedMarkup, dedicatedInCost |
| `medium` | none: the approved set's member (parity) |
| `large` | the same keys as `small` |

Small and Large use catalog pricing with the base fee set from the target VCP (decision M5 and the design's pricing rule). Medium keeps the approved relative basis.

### Business scenarios

| Option | Keys it sets | Investors |
|---|---|---|
| `conservative` | priceAdjustment, targetVcp, launches1 to launches5, activationRamp, launchDelay, collectionLag, costDecline, launchExpense, reserve, retirementLag, deliveryFloor, qualified, designRate, signRate | yes |
| `standard` | targetVcp only (read only in the catalog basis, so Medium's results do not move) | yes |
| `premium` | priceAdjustment, targetVcp, launches1 to launches5, activationRamp, costDecline, launchExpense, reserve, qualified, designRate, signRate | yes |
| `premium-stress` | targetVcp, costDecline, launchDelay, collectionLag | yes, as in the approved set |
| `neutral` | priceAdjustment, targetVcp | no |
| `discount` | priceAdjustment, targetVcp | no |
| `assurance-proxy` | targetVcp, readinessLag, retirementLag | no |

Every scenario states both price keys, so the price position is the same whichever pricing basis the profile uses. The last four are the approved set's other presets, cut to scenario keys; the full presets stay in the `presets` list. The set as a whole is not served to investors until it is approved.

## Checks

Run with the repo's own parser and engine (a throwaway script, not committed):

- The set parses, and every profile and scenario patch passes `validateAxisPatch`.
- All 21 combinations (three profiles by seven scenarios) resolve and calculate without errors.
- **Parity passes.** The `calculate()` output digest for Medium with Standard equals the approved set's default case. The draft's own default preset gives the same digest.

## Open questions for Ralph (values in the private README)

1. Medium pricing: the design prices Medium from catalog components (baseFee, optionFees, overage, dedicatedLoadedCost with dedicatedMarkup); the approved set uses one relative fee. The year-one totals agree. Not applied.
2. Medium member alternatives (buildUpfront, buildIncremental, transitionCost): the design gives values; the approved set has none entered. Not applied.
3. collectionLag in Standard: the design differs from the approved set. Not applied; Premium follows Standard.
4. retirementLag in Standard: the design differs from the approved set (decision M15 keeps the approved value). Not applied; Premium follows Standard, Conservative carries the design's value.
5. The design's initial delivery cost multiplier (Conservative) and central budget multiplier (Premium) have no scenario key in engine 05.03. Left out: add keys or drop them.
6. Expected overage: the design gives an annual amount, the engine needs includedUnits, expectedUnits and overageRate. Left out; the target VCP rule folds it into baseFee, so totals still agree.
7. `premium-stress` loses its costPersonnel change and `assurance-proxy` loses resourceFloor and assuranceCost (profile keys); `neutral` and `discount` lose baseFee, which the relative basis does not read. `assurance-proxy` is relabeled to match what it now holds.
8. Naming: the legacy preset `premium` is today's case and stays the default preset (the parser requires one); the new scenario `premium` is the higher case. Relabel the preset before approval?
9. Small and Large take dedicatedInCost as already in costPersonnel, as the design's note says. Confirm.

## Ralph's answers (2026-12-13)

Rule: use values that keep the numbers close to the original pitch deck; adjust in UAT.

1. Medium pricing: keep the approved single relative fee. No change.
2. Medium member alternatives: approved; the design's values are in the base inputs.
3. collectionLag and retirementLag in Standard (and Premium): approved; the design's values are in the base inputs. Supersedes M15 for Standard.
4. The legacy preset `premium` is relabeled "Standard (+10%)"; its id is unchanged so saved scenarios resolve.

Questions 5 to 9 stay as drafted until UAT. The draft still parses and all 21 combinations calculate. Medium + Standard keeps the approved fee, gross profit, network size and Year 5 revenue; the timing change lowers Year 5 EBITDA and the lowest cash balance and raises the auto-sized raise (figures in the private README). Parity with the approved digest no longer holds, by design.

## Remaining gate

Upload waits for Ralph. On his go-ahead: upload the draft to staging storage, where the staff preview shows it and investors do not see it; then, once approved under a new version string, upload to production. Nothing reaches investors before then.
