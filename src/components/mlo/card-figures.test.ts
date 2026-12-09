import { test } from "node:test";
import assert from "node:assert/strict";
import { cardFigures } from "./card-figures";
import { compute, DEFAULT_INPUTS } from "../services/estimate/model";
import { money, num, pct } from "../services/estimate/format";
import { estimateHref } from "../services/estimate/query";
import { financialCard } from "../../content/mlo";

/**
 * The financial card shows the MSO value estimate for the typical firm. Its
 * figures must equal the model's output for the default inputs, which are
 * also the inputs the card's button opens the estimate with.
 */
const m = compute(DEFAULT_INPUTS);
const f = cardFigures();

test("the card uses the estimate's default inputs: the typical firm", () => {
  assert.equal(DEFAULT_INPUTS.partners, 5);
  assert.equal(DEFAULT_INPUTS.attorneys, 7);
  assert.equal(DEFAULT_INPUTS.revenue, 9_000_000);
  assert.equal(DEFAULT_INPUTS.upside, false, "the base case: upside off by default");
  assert.equal(estimateHref(DEFAULT_INPUTS), "/services/estimate?partners=5&attorneys=7&revenue=9000000");
  assert.equal(f.partners, DEFAULT_INPUTS.partners);
  assert.equal(f.attorneys, DEFAULT_INPUTS.attorneys);
});

test("headline figures equal the model's output", () => {
  assert.equal(f.perPartner, money(m.ppp2 - m.ppp));
  assert.equal(f.annual, money(m.feeSaving));
  assert.equal(f.fiveYear, money(m.fiveYearSaving));
  assert.equal(f.feeDiscount, pct(m.feeDiscount));
  assert.equal(f.glide, pct(DEFAULT_INPUTS.glide));
  assert.equal(f.hoursPerLawyer, num(m.hoursPerLawyerFreed));
  // The per-partner gain is the firm's saving shared across its partners.
  assert.ok(Math.abs(m.ppp2 - m.ppp - m.feeSaving / DEFAULT_INPUTS.partners) < 1e-6);
});

test("today versus with the MSO equals the model's output", () => {
  const rows = Object.fromEntries(f.table.map((r) => [r.label, r]));
  assert.deepEqual(rows.opex, { label: "opex", today: money(m.opex), mso: money(m.opex2) });
  assert.deepEqual(rows.profit, { label: "profit", today: money(m.profit), mso: money(m.profit2) });
  assert.deepEqual(rows.margin, { label: "margin", today: pct(m.margin), mso: pct(m.margin2) });
  assert.deepEqual(rows.ppp, { label: "ppp", today: money(m.ppp), mso: money(m.ppp2) });
  assert.deepEqual(Object.keys(financialCard.firm.tableRows).sort(), Object.keys(rows).sort());
});

test("the card reads as the published copy for the default inputs", () => {
  const c = financialCard.firm;
  assert.equal(c.figure(f), "About $51k more profit per partner each year, from a lower fee alone.");
  assert.equal(
    c.support(f),
    "$257k a year for the whole firm once the work has moved, and $1.96M over five years, before transition costs.",
  );
  assert.equal(
    c.caption(f),
    "An illustrative firm with 5 partners, 7 other lawyers and $9M in revenue. Illustrative estimate based on representative assumptions, not a forecast. Transition costs and funding arrangements are agreed in the business case.",
  );
  assert.deepEqual(
    f.table.map((r) => [r.today, r.mso]),
    [
      ["$4.28M", "$4.02M"],
      ["$3.25M", "$3.51M"],
      ["36%", "39%"],
      ["$650k", "$701k"],
    ],
  );
  const [cost, capacity] = c.values(f);
  assert.match(cost.body, /starts 10% below .* \(illustrated at 3%\)/);
  assert.match(capacity.body, /^About 170 hours per lawyer a year are released\. That is capacity, not a saving/);
});

test("the card carries no member equity and no funding promise (owner, 2026-12-08)", () => {
  const values = financialCard.firm.values(f);
  assert.equal(values[2].title, "Predictable cost.");
  const text = [financialCard.firm.title, financialCard.firm.caption(f), financialCard.firm.support(f), ...values.map((v) => `${v.title} ${v.body}`)].join(" ");
  assert.doesNotMatch(text, /equity|stake|own part|funded by|no upfront investment|no extra charge/i);
  assert.match(financialCard.firm.caption(f), /Transition costs and funding arrangements are agreed in the business case\./);
});
