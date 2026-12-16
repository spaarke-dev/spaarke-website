import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { canSeeInvestor, requireAdmin } from "@/lib/market/auth";
import { isMarketConfigured } from "@/lib/market/tables";
import { getCampaign } from "@/lib/market/campaigns";
import { isVisibleTo } from "@/lib/market/visibility";
import {
  BAND_NAMES,
  FIT_RULESET,
  FIT_SCORES,
  FIT_THRESHOLDS,
  FIT_WEIGHTS,
  MATRIX_HIGH,
  MATRIX_MIN_ANSWERED,
  MATRIX_NAMES,
  MIN_COVERAGE,
  MODEL_CAP,
} from "@/lib/engagement/fit-score";
import { FIT_OPTIONS, FIT_QUESTIONS, QUESTION_NAMES, fitTexts, optionLabel } from "@/lib/market/investor-answers";
import { ArrowLeft20Regular } from "@/components/admin/icons";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Investment Fit rules" };

const TEXTS = fitTexts("");

/**
 * The Investment Fit assessment rules (ruleset v2, Ralph's brief 2026-12-16),
 * shown read only. They live in code, versioned and tested: a change is a
 * pull request (Ralph, 2026-12-16). Investor role only. The assessment is a
 * guide for both sides: no rule here grants, limits or removes access.
 */
export default async function FitRulesPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const access = await requireAdmin(`/admin/campaigns/${encodeURIComponent(slug)}/fit-rules`);
  if (access.status !== "ok") return null;
  if (!isMarketConfigured() || !canSeeInvestor(access.principal)) notFound();
  const campaign = await getCampaign(slug);
  if (!campaign || campaign.kind !== "raise" || !isVisibleTo(campaign, access.principal.roles)) notFound();

  return (
    <article className="space-y-6">
      <div>
        <Link href={`/admin/campaigns/${campaign.slug}`} className="inline-flex items-center gap-1 text-sm text-fg-mid hover:underline">
          <ArrowLeft20Regular aria-hidden /> {campaign.name}
        </Link>
        <h1 className="mt-3 text-2xl font-semibold">Investment Fit rules</h1>
        <div className="mt-2 max-w-3xl space-y-2 text-sm text-fg-mid">
          <p>
            Ruleset <code className="font-mono">{FIT_RULESET}</code>, read only: the rules are kept in code and tested, so a
            change goes through a pull request. Investors see a result in words, never a number. The assessment is a guide,
            never a decision: nothing opens or closes because of it, and the disposition stays yours. The weights and
            thresholds are proposed management policy, not validated predictors.
          </p>
          <p>
            <strong className="font-medium text-fg">Overall</strong> = sum of weight times score over the answered questions,
            divided by their weights. <strong className="font-medium text-fg">Coverage</strong> = the answered weights, out of
            100. Unanswered, skipped and prefer-not-to-say answers stay unscored; explicit negatives score 0. Multi-select
            questions take the best answer chosen; &ldquo;not an investment opportunity at this time&rdquo; scores Next steps 0.
          </p>
        </div>
      </div>

      <section aria-labelledby="fit-results" className="max-w-3xl space-y-2 text-sm">
        <h2 id="fit-results" className="text-lg font-semibold">
          Results, first rule that applies
        </h2>
        <ol className="list-decimal space-y-1 pl-5 text-fg-mid">
          <li>Outside-model mandate, outside thesis focus or no current interest: {BAND_NAMES.different}.</li>
          <li>Later stage only (growth chosen alone): {BAND_NAMES.different}, with timing wording.</li>
          <li>
            Coverage under {MIN_COVERAGE}%, or no business model or growth answer: {BAND_NAMES.insufficient} (neutral, not
            scored).
          </li>
          <li>Pure-play focus or a model score of {MODEL_CAP} or less: at most {BAND_NAMES.explore}.</li>
          <li>
            Otherwise: {FIT_THRESHOLDS.strong} and over {BAND_NAMES.strong}; {FIT_THRESHOLDS.promising} to under{" "}
            {FIT_THRESHOLDS.strong} {BAND_NAMES.promising}; {FIT_THRESHOLDS.explore} to under {FIT_THRESHOLDS.promising}{" "}
            {BAND_NAMES.explore}; under {FIT_THRESHOLDS.explore} {BAND_NAMES.different}.
          </li>
        </ol>
        <p className="text-fg-mid">
          Internal matrix (staff only): strategic alignment (thesis, model, growth; 70) against readiness (stage, size,
          contribution, next steps; 30), each high at {MATRIX_HIGH} or more: {MATRIX_NAMES.priority} (both high),{" "}
          {MATRIX_NAMES.cultivate} (alignment high), {MATRIX_NAMES.differences} (readiness high), {MATRIX_NAMES.connected}{" "}
          (neither). Not classified while either axis has under {Math.round(MATRIX_MIN_ANSWERED * 100)}% of its weight answered.
        </p>
      </section>

      <section aria-labelledby="fit-scores" className="space-y-3">
        <h2 id="fit-scores" className="text-lg font-semibold">
          Weights and scores
        </h2>
        <div className="grid gap-4 md:grid-cols-2">
          {FIT_QUESTIONS.map((q) => (
            <table key={q} className="w-full text-sm">
              <caption className="pb-1 text-left font-medium">
                {QUESTION_NAMES[q]} <span className="text-fg-mid font-normal">({FIT_WEIGHTS[q]}%)</span>
              </caption>
              <tbody>
                {FIT_OPTIONS[q].map((o) => (
                  <tr key={o} className="border-line border-t">
                    <td className="py-1 pr-3 text-fg-mid">{optionLabel(TEXTS, q, o)}</td>
                    <td className="py-1 text-right tabular-nums">{FIT_SCORES[q][o] ?? "Unscored"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ))}
        </div>
      </section>
    </article>
  );
}
