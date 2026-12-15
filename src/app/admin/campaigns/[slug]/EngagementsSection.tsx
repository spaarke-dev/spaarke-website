import Link from "next/link";
import { listMembers } from "@/lib/market/campaigns";
import { DISPOSITION_LABELS, isInformational, listEngagements, type Disposition } from "@/lib/engagement/records";
import { isDiligenceOpen } from "@/lib/engagement/authorize";
import { Badge } from "@/components/admin/Badge";
import { EngagementActions } from "@/components/admin/EngagementActions";
import { formatDay } from "@/components/admin/format";
import { WorkspaceFeatures } from "@/components/admin/WorkspaceFeatures";
import { FEATURE_LABELS, WORKSPACE_FEATURES, type FeatureSetting, type WorkspaceFeature } from "@/lib/engagement/features";

/**
 * The engagements of a raise (Engagement Method FR-25, FR-26): the people at
 * one firm together, with diligence and Ralph's disposition. Diligence opens
 * only here, by Spaarke, never by a stage or a fit score.
 */
export async function EngagementsSection({
  slug,
  names,
  campaign,
}: {
  slug: string;
  names: Map<string, string>;
  /** The campaign's workspace features, which an engagement follows unless it overrides them. */
  campaign: Record<WorkspaceFeature, FeatureSetting>;
}) {
  const [engagements, members] = await Promise.all([listEngagements(slug), listMembers(slug)]);
  if (!engagements.length) return null;
  const people = new Map<string, string[]>();
  for (const m of members) {
    if (!m.engagementId) continue;
    people.set(m.engagementId, [...(people.get(m.engagementId) ?? []), m.contactId]);
  }
  const options = (Object.keys(DISPOSITION_LABELS) as Disposition[]).map((d) => ({ value: d, label: DISPOSITION_LABELS[d] }));

  return (
    <section aria-labelledby="engagements" className="space-y-3">
      <h2 id="engagements" className="text-lg font-semibold">
        Engagements
      </h2>
      <p className="text-sm text-fg-mid">
        The people at one firm share an engagement. Open diligence when you and the firm agree to go further: its material and
        files then open for everyone in it, until you close it. Deferred and not aligned show the firm an informational view
        without funding prompts; nobody loses access.
      </p>
      <ul className="divide-y divide-line rounded-lg border border-line bg-surface">
        {engagements.map((e) => {
          const open = isDiligenceOpen(e);
          const ids = people.get(e.id) ?? [];
          return (
            <li key={e.id} className="flex flex-col gap-3 p-3 lg:flex-row lg:items-start lg:justify-between">
              <div className="min-w-0 space-y-1 [overflow-wrap:anywhere]">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">{e.name}</span>
                  {open ? <Badge tone="blue">Diligence open</Badge> : e.diligence?.closedAt ? <Badge tone="neutral">Diligence closed</Badge> : null}
                  {e.disposition ? (
                    <Badge tone={isInformational(e) ? "amber" : "neutral"}>{DISPOSITION_LABELS[e.disposition.state]}</Badge>
                  ) : null}
                  {WORKSPACE_FEATURES.filter((f) => e.features?.[f]).map((f) => (
                    <Badge key={f} tone="neutral">
                      {FEATURE_LABELS[f]} {e.features?.[f] === "show" ? "shown" : "hidden"}
                    </Badge>
                  ))}
                </div>
                <div className="text-xs text-fg-mid">
                  {ids.length
                    ? ids.map((id, i) => (
                        <span key={id}>
                          {i ? ", " : ""}
                          <Link href={`/admin/contacts/${id}`} className="hover:underline">
                            {names.get(id) ?? "a member"}
                          </Link>
                        </span>
                      ))
                    : "No members yet"}
                </div>
                {e.diligence ? (
                  <div className="text-xs text-fg-mid">
                    Diligence opened {formatDay(e.diligence.openedAt)} by {e.diligence.openedBy}: {e.diligence.reason}
                    {e.diligence.closedAt ? ` · closed ${formatDay(e.diligence.closedAt)} by ${e.diligence.closedBy ?? "Spaarke"}` : ""}
                  </div>
                ) : null}
                {e.disposition ? (
                  <div className="text-xs text-fg-mid">
                    {DISPOSITION_LABELS[e.disposition.state]}, {formatDay(e.disposition.at)} by {e.disposition.by}: {e.disposition.rationale}
                    {e.disposition.nextAction ? ` · Next: ${e.disposition.nextAction}` : ""}
                  </div>
                ) : null}
                <details className="pt-1">
                  <summary className="cursor-pointer text-xs text-fg-mid hover:text-fg">Workspace features</summary>
                  <div className="pt-2">
                    <WorkspaceFeatures level="engagement" slug={slug} id={e.id} name={e.name} settings={e.features} campaign={campaign} />
                  </div>
                </details>
              </div>
              <EngagementActions
                slug={slug}
                id={e.id}
                name={e.name}
                diligenceOpen={open}
                dispositions={options}
                current={e.disposition ? { state: e.disposition.state, rationale: e.disposition.rationale, nextAction: e.disposition.nextAction } : undefined}
              />
            </li>
          );
        })}
      </ul>
    </section>
  );
}
