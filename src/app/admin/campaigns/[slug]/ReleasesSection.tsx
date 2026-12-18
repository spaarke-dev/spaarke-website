import Link from "next/link";
import type { Campaign } from "@/lib/market/campaigns";
import type { Principal } from "@/lib/market/principal";
import { canApprove } from "@/lib/plan/approval";
import { RELEASE_ONE_AUDIENCES } from "@/lib/reports/release-admin";
import { publishGate, releaseStatus, SEES_LABELS, versionText, type LiveModel, type ReleaseStatus } from "@/lib/reports/release-status";
import { blobReleaseStore, type ReleaseDeps } from "@/lib/reports/releases";
import type { Audience } from "@/lib/reports/types";
import { Badge } from "@/components/admin/Badge";
import { formatDay } from "@/components/admin/format";
import { publishLiveModelAction } from "@/app/admin/reports/releases/actions";
import { liveModel, publishedWithSet } from "@/app/admin/reports/releases/resolve";

const button = "rounded-full bg-black px-4 py-2 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-50";

const TONE: Record<ReleaseStatus["state"], { label: string; tone: "blue" | "amber" | "neutral" }> = {
  matches: { label: "Up to date", tone: "blue" },
  behind: { label: "Behind the live model", tone: "amber" },
  other: { label: "Not the default case", tone: "amber" },
  none: { label: "No release", tone: "neutral" },
};

/**
 * What investors see (Ralph, 2026-12-17): per audience, the release published
 * now, whether it matches the live model, and for approvers one button that
 * publishes the live model to that audience. The full history and rollback
 * stay on the release page.
 */
export async function ReleasesSection({
  campaign,
  principal,
  notice,
  error,
}: {
  campaign: Pick<Campaign, "slug" | "name" | "kind">;
  principal: Principal;
  notice?: string;
  error?: string;
}) {
  const store = blobReleaseStore();
  const deps: ReleaseDeps | null = store ? { store } : null;
  const approver = canApprove(principal);
  let live: LiveModel | null = null;
  let readError = "";
  const rows: { audience: Audience; status: ReleaseStatus }[] = [];
  try {
    live = await liveModel(campaign);
    for (const audience of RELEASE_ONE_AUDIENCES) {
      const { release, pinned } = deps ? await publishedWithSet(deps, campaign.slug, audience) : { release: null, pinned: null };
      rows.push({ audience, status: releaseStatus(release, pinned, live, (iso) => formatDay(iso)) });
    }
  } catch (err) {
    console.error("[releases] campaign page could not read releases:", (err as Error).message);
    readError = "The releases could not be read. Try again, or open the release page.";
  }

  return (
    <section aria-labelledby="releases-heading" id="releases" className="space-y-3">
      <h2 id="releases-heading" className="text-lg font-semibold">
        What investors see
      </h2>
      <p className="text-sm text-fg-mid">
        A release fixes what investors see in the reports and where the Scenario Lab opens: an approved snapshot of the model. Publishing the live
        model here takes the model investors are served now, on its default case, and shows it to that group of investors.
      </p>
      {notice ? (
        <p role="status" className="rounded-md border border-spaarke-blue/40 bg-spaarke-blue/5 px-4 py-3 text-sm">
          {notice}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="rounded-md border border-[#8b2525]/40 px-4 py-3 text-sm text-[#8b2525]">
          {error}
        </p>
      ) : null}
      {readError ? (
        <p role="alert" className="text-sm text-[#8b2525]">
          {readError}
        </p>
      ) : (
        <ul className="space-y-3">
          {rows.map(({ audience, status }) => {
            const gate = publishGate({ approver, state: status.state, live, storage: Boolean(deps) });
            const who = SEES_LABELS[audience] ?? audience;
            return (
              <li key={audience} className="space-y-2 rounded-lg border border-line p-4 text-sm">
                <p className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold">{who}</span>
                  <Badge tone={TONE[status.state].tone}>{TONE[status.state].label}</Badge>
                </p>
                <p>{status.current}</p>
                {status.comparison ? <p className={status.state === "matches" ? "text-fg-mid" : ""}>{status.comparison}</p> : null}
                {approver ? (
                  <form action={publishLiveModelAction} className="space-y-2 pt-1">
                    <input type="hidden" name="program" value={campaign.slug} />
                    <input type="hidden" name="audience" value={audience} />
                    <input type="hidden" name="setVersion" value={live?.version ?? ""} />
                    <fieldset disabled={!gate.allowed} className="space-y-2">
                      {gate.allowed && live ? (
                        <label className="flex items-start gap-2">
                          <input type="checkbox" name="confirm" value="yes" required className="mt-1 h-4 w-4" />
                          <span>
                            I confirm: publish model version {versionText(live)}, {live.caseLabel ?? "default case"}, to{" "}
                            {who.toLowerCase()} in {campaign.name}. They see it at once.
                          </span>
                        </label>
                      ) : null}
                      <button type="submit" className={button}>
                        Publish the live model to these investors
                      </button>
                    </fieldset>
                    {gate.allowed ? null : <p className="text-fg-mid">{gate.reason}</p>}
                  </form>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
      <p className="text-sm">
        <Link href={`/admin/reports/releases?program=${encodeURIComponent(campaign.slug)}`} className="text-fg-mid hover:underline">
          Release history and rollback
        </Link>
      </p>
    </section>
  );
}
