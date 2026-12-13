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

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Report renderer preview", robots: { index: false, follow: false } };

const VARIANTS: { variant: Variant; title: string; use: string }[] = [
  { variant: "card", title: "Card", use: "Tiles on Our Pitch, the investor overview and the website." },
  { variant: "exhibit", title: "Exhibit", use: "Slide-sized, for decks and Print Analysis." },
  { variant: "interactive", title: "Interactive", use: "The labs: the host supplies the editable assumptions." },
  { variant: "detailed", title: "Detailed", use: "Schedules and methodology, for the Business Plan and diligence." },
  { variant: "performance", title: "Performance", use: "Approved baseline against actuals, a later phase." },
];

/**
 * Staff preview of the report renderers (BP-03 task 006): one synthetic
 * exhibit, calculated from the synthetic test fixture, in every variant.
 * Admins with the investor role only; anyone else gets a 404.
 */
export default async function ReportPreviewPage() {
  const access = await requireAdmin("/admin/reports/preview");
  if (access.status !== "ok") return null;
  if (!canSeeInvestor(access.principal)) notFound();

  const result = calculate(syntheticV5);
  const identity = exhibitIdentity(PREVIEW_EXHIBIT, {
    scenarioLabel: "Synthetic test scenario",
    asOf: new Date().toISOString().slice(0, 10),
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
    </article>
  );
}
