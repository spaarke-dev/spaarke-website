import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { canSeeInvestor, requireAdmin } from "@/lib/market/auth";
import { calculate, INVESTOR_V5_ENGINE_VERSION } from "@/lib/scenario/investor-v5";
import { syntheticV5 } from "@/lib/scenario/commercial/fixtures";
import { versionLabel } from "@/lib/scenario/versions";
import type { Variant } from "@/lib/reports/types";
import { ExhibitView, exhibitIdentity } from "@/components/reports/ExhibitView";
import { PREVIEW_EXHIBIT } from "@/components/reports/preview-exhibit";
import { investmentSource, staffReportExhibits } from "@/lib/reports/staff-exhibits";
import { SYNTHETIC_STAFF_INVESTMENT, syntheticDownside } from "@/lib/reports/r6/fixture";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Report renderer preview", robots: { index: false, follow: false } };

const VARIANTS: { variant: Variant; title: string; use: string }[] = [
  { variant: "card", title: "Card", use: "Tiles on Our Pitch, the investor overview and the website." },
  { variant: "exhibit", title: "Exhibit", use: "Slide-sized, for decks and Print Analysis." },
  { variant: "interactive", title: "Interactive", use: "The labs: the host supplies the editable assumptions." },
  { variant: "detailed", title: "Detailed", use: "Schedules and methodology, for the Business Plan and diligence." },
  { variant: "performance", title: "Performance", use: "Approved baseline against actuals, a later phase." },
];

/** The R6 variants shown here: exhibit (Print Analysis) and detailed. */
const R6_VARIANTS: { variant: Variant; title: string }[] = [
  { variant: "exhibit", title: "Exhibit" },
  { variant: "detailed", title: "Detailed" },
];

/**
 * Staff preview of the report renderers (BP-03 task 006): one synthetic
 * exhibit, calculated from the synthetic test fixture, in every variant.
 * Admins with the investor role only; anyone else gets a 404.
 *
 * Below it, the staff-only R6 exhibits (task 071, decision M6), from the
 * synthetic staff investment fixture over the synthetic scenario and a weaker
 * downside run. Investors never reach this page or the staff registry.
 */
export default async function ReportPreviewPage() {
  const access = await requireAdmin("/admin/reports/preview");
  if (access.status !== "ok") return null;
  if (!canSeeInvestor(access.principal)) notFound();

  const result = calculate(syntheticV5);
  const r6 = investmentSource(SYNTHETIC_STAFF_INVESTMENT, { outputs: result }, { outputs: calculate(syntheticDownside(syntheticV5)) });
  const r6Exhibits = staffReportExhibits("investment-value");
  const asOf = new Date().toISOString().slice(0, 10);
  const identity = exhibitIdentity(PREVIEW_EXHIBIT, {
    scenarioLabel: "Synthetic test scenario",
    asOf,
    versionLine: versionLabel(INVESTOR_V5_ENGINE_VERSION),
  });

  return (
    <article className="space-y-10">
      <div>
        <h1 className="text-2xl font-semibold">Report renderer preview</h1>
        <p className="mt-2 max-w-3xl text-sm text-fg-mid">
          One synthetic exhibit in every variant, read from the synthetic test inputs. The figures are not Spaarke&apos;s assumptions. Every variant
          should show the same values.
        </p>
        <p className="mt-2 text-sm">
          <Link href="/admin/reports/releases" className="font-medium text-spaarke-blue hover:underline">
            Report releases
          </Link>
          <span className="text-fg-mid">: propose, approve, publish and roll back what each audience is served.</span>
        </p>
      </div>
      {VARIANTS.map((v) => (
        <section key={v.variant} aria-labelledby={`variant-${v.variant}`} className="space-y-3">
          <div>
            <h2 id={`variant-${v.variant}`} className="text-lg font-semibold">
              {v.title}
            </h2>
            <p className="text-sm text-fg-mid">{v.use}</p>
          </div>
          <div className={v.variant === "card" ? "max-w-sm" : ""}>
            <ExhibitView
              exhibit={PREVIEW_EXHIBIT}
              result={result}
              variant={v.variant}
              identity={identity}
              assumptions={
                v.variant === "interactive" ? (
                  <p className="text-[13px] leading-relaxed text-fg-mid">
                    The host lab places its assumption controls here. An edit recalculates the scenario and passes the new result; the chart
                    keeps no state of its own.
                  </p>
                ) : undefined
              }
            />
          </div>
        </section>
      ))}
      <section aria-labelledby="r6-staff" className="border-line space-y-6 border-t pt-8" data-r6-staff="">
        <div>
          <h2 id="r6-staff" className="text-lg font-semibold">
            R6 Enterprise &amp; Investment Value (staff only)
          </h2>
          <p className="mt-1 max-w-3xl text-sm text-fg-mid">
            Staff only until the terms are approved and counsel reviews the return illustrations (decision M6). Synthetic investment inputs over
            the synthetic scenario and a weaker downside run; the figures are not Spaarke&apos;s assumptions or the terms of any instrument.
          </p>
        </div>
        {r6Exhibits.flatMap((e) =>
          R6_VARIANTS.filter((v) => e.variants.includes(v.variant)).map((v) => (
            <div key={`${e.exhibitId}-${v.variant}`} className="space-y-2">
              <h3 className="text-base font-semibold">
                {e.title}: {v.title}
              </h3>
              <ExhibitView
                exhibit={e}
                result={r6}
                variant={v.variant}
                headingLevel={4}
                identity={exhibitIdentity(e, { scenarioLabel: "Synthetic test scenario, staff investment fixture", asOf, versionLine: versionLabel(INVESTOR_V5_ENGINE_VERSION) })}
              />
            </div>
          )),
        )}
      </section>
    </article>
  );
}
