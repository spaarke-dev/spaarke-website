import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/market/auth";
import { staffCanReadPlans } from "@/lib/plan/access";
import { listCampaigns } from "@/lib/market/campaigns";
import { isMarketConfigured } from "@/lib/market/tables";
import { isVisibleTo } from "@/lib/market/visibility";
import { listPlans, type PlanSummary } from "@/lib/plan/store";
import { currentSet, isApprovedV5 } from "@/lib/scenario/assumption-sets";
import { Badge } from "@/components/admin/Badge";
import { DataTable, type Column } from "@/components/admin/DataTable";
import { EmptyState } from "@/components/admin/EmptyState";
import { formatWhen } from "@/components/admin/format";
import { NewPlanForm } from "@/components/plan/NewPlanForm";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Business Planning Lab" };

/**
 * The Business Planning Lab's plan list (BP-01 FR-61, task 050). Admins with
 * the investor role only; anyone else gets a 404, so the page does not reveal
 * that plans exist. Records only: no figures are read here.
 */

const SEED_LABELS: Record<string, string> = { "assumption-set": "Approved assumptions", reference: "Historical reference", plan: "Another plan" };
const STATUS_LABELS: Record<string, string> = { draft: "Draft", "under-review": "Under review", approved: "Approved", superseded: "Superseded" };

const columns: Column<PlanSummary>[] = [
  {
    key: "name",
    header: "Plan",
    cell: (p) => (
      <Link href={`/admin/plan/${p.planId}`} className="font-medium hover:underline">
        {p.name}
      </Link>
    ),
  },
  { key: "version", header: "Version", cell: (p) => `v${p.latestVersion}${p.approvedVersion ? ` (approved v${p.approvedVersion})` : ""}` },
  {
    key: "status",
    header: "Status",
    cell: (p) => (p.locked ? <Badge>Locked reference</Badge> : <Badge tone={p.status === "approved" ? "blue" : p.status === "under-review" ? "amber" : "neutral"}>{STATUS_LABELS[p.status] ?? p.status}</Badge>),
  },
  { key: "seed", header: "Started from", cell: (p) => SEED_LABELS[p.seedKind] ?? p.seedKind, className: "hidden md:table-cell" },
  { key: "updated", header: "Updated", cell: (p) => formatWhen(p.updatedAt), className: "hidden sm:table-cell" },
];

export default async function PlanListPage() {
  const access = await requireAdmin("/admin/plan");
  if (access.status !== "ok") return null;
  if (!isMarketConfigured() || !(await staffCanReadPlans(access.principal))) notFound();
  const [plans, campaigns] = await Promise.all([listPlans(), listCampaigns()]);
  const raises = campaigns.filter((c) => c.kind === "raise" && isVisibleTo(c, access.principal.roles));
  // Commercial mode seeds only from an approved v5 set (BP-02 task 083); the form offers it only then.
  const approvedV5 = await Promise.all(raises.map(async (c) => isApprovedV5(await currentSet(c.slug, "investor-v5").catch(() => null))));
  const programs = raises.map((c, i) => ({ slug: c.slug, name: c.name, commercial: approvedV5[i] }));
  const sources = plans.filter((p) => !p.locked).map((p) => ({ planId: p.planId, name: p.name, latestVersion: p.latestVersion }));
  const hasReference = plans.some((p) => p.locked);

  return (
    <article className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold">Business Planning Lab</h1>
        <p className="mt-2 max-w-3xl text-sm text-fg-mid">
          Spaarke&apos;s five-year business plan and 24-month budget on the Scenario Lab&apos;s engine: the Firm-MSO network, the central team and
          budget, and the three financial statements, monthly. Plans stay internal; only Ralph approves and publishes.
        </p>
      </div>
      <section aria-labelledby="plans" className="space-y-3">
        <h2 id="plans" className="text-lg font-semibold">
          Plans
        </h2>
        {plans.length ? (
          <DataTable rows={plans} columns={columns} rowKey={(p) => p.planId} caption="Plans" />
        ) : (
          <EmptyState title="No plans yet">Start one below from the approved assumptions.</EmptyState>
        )}
      </section>
      <section aria-labelledby="new-plan" className="space-y-3">
        <h2 id="new-plan" className="text-lg font-semibold">
          New plan
        </h2>
        <NewPlanForm programs={programs} plans={sources} hasReference={hasReference} />
      </section>
    </article>
  );
}
