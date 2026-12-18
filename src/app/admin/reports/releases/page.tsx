import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { canSeeInvestor, requireAdmin } from "@/lib/market/auth";
import { listCampaigns } from "@/lib/market/campaigns";
import { isMarketConfigured } from "@/lib/market/tables";
import { isVisibleTo } from "@/lib/market/visibility";
import { canApprove } from "@/lib/plan/approval";
import { CONSUMERS } from "@/lib/reports/dependencies";
import { AUDIENCE_LABELS, knownReleaseIds, newReleaseId, readStoredSnapshot, RELEASE_ONE_AUDIENCES, type Proposal } from "@/lib/reports/release-admin";
import { isOlderRelease, pinnedSnapshot, versionText } from "@/lib/reports/release-status";
import { blobReleaseStore, currentRelease, readPointer, readRelease, ReleaseError, type Release, type ReleaseDeps, type ReleasePointer } from "@/lib/reports/releases";
import type { Audience } from "@/lib/reports/types";
import { Badge } from "@/components/admin/Badge";
import { EmptyState } from "@/components/admin/EmptyState";
import { formatWhen } from "@/components/admin/format";
import { approveReleaseAction, publishReleaseAction, rollbackReleaseAction } from "./actions";
import { param, SNAPSHOT_SOURCES, stage, type SnapshotSource, type StagedSnapshot } from "./resolve";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Report releases", robots: { index: false, follow: false } };

const PATH = "/admin/reports/releases";
const field = "mt-1 block w-full rounded-md border border-line-strong bg-surface px-3 py-2 text-sm";
const button = "rounded-full bg-black px-4 py-2 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-50";
const quiet = "rounded-full border border-line-strong px-4 py-2 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-50";

const SOURCE_LABELS: Record<SnapshotSource, { title: string; help: string }> = {
  served: { title: "Current served set", help: "The set investors are served now, on its default case. A snapshot is made from it when you approve." },
  stored: { title: "Stored snapshot", help: "A snapshot an earlier release stored. Enter its id." },
  shared: { title: "Shared scenario", help: "A scenario shared in one of this program's engagements. Enter <engagement id>:<snapshot id>." },
};

const SURFACE = new Map(CONSUMERS.map((c) => [c.consumerId, c.surface]));
const short = (h: string) => `${h.slice(0, 12)}...`;

type Search = Record<string, string | string[] | undefined>;

/**
 * Staff page for report releases (BP-03 task 062, contract L4, decision M17).
 * Per audience: the current release, the pointer history, a proposal staged
 * from a snapshot with its diff and affected consumers, and the approve,
 * publish and roll back steps. Staging writes nothing; only approvers
 * (PLAN_APPROVERS) approve, publish and roll back. Admins with the investor
 * role only; anyone else gets a 404. Ids and hashes only, no figures.
 */
export default async function ReleasesPage({ searchParams }: { searchParams: Promise<Search> }) {
  const access = await requireAdmin(PATH);
  if (access.status !== "ok") return null;
  if (!canSeeInvestor(access.principal)) notFound();
  const sp = await searchParams;

  const header = (title = "Report releases") => (
    <div>
      <p className="text-sm">
        <Link href="/admin/reports/preview" className="text-fg-mid hover:underline">
          Report renderer preview
        </Link>
      </p>
      <h1 className="mt-1 text-2xl font-semibold [overflow-wrap:anywhere]">{title}</h1>
      <p className="mt-2 max-w-3xl text-sm text-fg-mid">
        A release pins one snapshot and the exhibit versions every surface renders from it, for one audience. Propose a release from a snapshot, review
        what it changes and which surfaces it reaches, then an approver stores it and publishes it. Releases never change once stored; rolling back
        points the audience at the release before.
      </p>
    </div>
  );

  const store = blobReleaseStore();
  if (!store || !isMarketConfigured()) {
    return (
      <article className="space-y-8">
        {header()}
        <EmptyState title="Storage is not configured">Releases are kept in private storage. Set the storage connection setting to use this page.</EmptyState>
      </article>
    );
  }
  const deps: ReleaseDeps = { store };

  const programs = (await listCampaigns()).filter((c) => c.kind === "raise" && isVisibleTo(c, access.principal.roles));
  const campaign = programs.find((c) => c.slug === param(sp.program)) ?? programs[0];
  if (!campaign) {
    return (
      <article className="space-y-8">
        {header()}
        <EmptyState title="No raise program">Releases belong to an investor program. None is visible to you.</EmptyState>
      </article>
    );
  }

  const approver = canApprove(access.principal);
  const who = access.principal.userDetails || `${access.principal.identityProvider}:${access.principal.userId}`;
  const notice = param(sp.notice);
  const error = param(sp.error);
  const stagedAudience = param(sp.audience) as Audience;
  const freshRelease = param(sp.release);
  const freshAudience = param(sp.releaseAudience) as Audience;

  const sections = await Promise.all(
    RELEASE_ONE_AUDIENCES.map(async (audience) => {
      let current: Release | null = null;
      let pointer: ReleasePointer | null = null;
      let readError = "";
      try {
        [current, pointer] = await Promise.all([currentRelease(deps, campaign.slug, audience), readPointer(deps, campaign.slug, audience)]);
      } catch (err) {
        console.error("[releases] could not read", audience, (err as Error).message);
        readError = "The releases for this audience could not be read.";
      }
      let staged: { proposal: Proposal; snapshot: StagedSnapshot } | null = null;
      let stageError = "";
      const source = stagedAudience === audience ? param(sp.source) : "";
      const ref = stagedAudience === audience ? param(sp.ref) : "";
      if (source && !readError) {
        try {
          staged = await stage(deps, campaign, audience, source, ref, who);
        } catch (err) {
          stageError = err instanceof ReleaseError ? err.message : "The proposal could not be staged.";
          if (!(err instanceof ReleaseError)) console.error("[releases] staging failed:", (err as Error).message);
        }
      }
      const known = knownReleaseIds(pointer?.history ?? [], current?.supersedes ? [current.supersedes] : []);
      if (freshAudience === audience && freshRelease && !known.includes(freshRelease)) known.unshift(freshRelease);
      const publishable = await Promise.all(
        known
          .filter((id) => id !== current?.releaseId)
          .map(async (id) => {
            // A stored release approved before the published one would take investors back: say so.
            const r = readError ? null : await readRelease(deps, campaign.slug, audience, id).catch(() => null);
            const older = r ? isOlderRelease(r, current) : false;
            const model = r ? await modelOf(deps, campaign.slug, r.snapshotId) : "";
            return { id, older, model };
          }),
      );
      const currentModel = current ? await modelOf(deps, campaign.slug, current.snapshotId) : "";
      return { audience, current, currentModel, pointer, readError, staged, stageError, source, ref, publishable };
    }),
  );

  return (
    <article className="space-y-10">
      {header(`Releases for ${campaign.name}`)}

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

      <section className="space-y-3 rounded-lg border border-line p-4 text-sm">
        {programs.length > 1 ? (
          <form method="get" action={PATH} className="flex flex-wrap items-end gap-3">
            <label className="block font-medium">
              Campaign
              <select name="program" defaultValue={campaign.slug} className={field}>
                {programs.map((p) => (
                  <option key={p.slug} value={p.slug}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
            <button type="submit" className={quiet}>
              Switch campaign
            </button>
          </form>
        ) : (
          <p>
            Campaign: <span className="font-medium">{campaign.name}</span>
          </p>
        )}
        <p className={approver ? "" : "text-fg-mid"}>
          {approver
            ? "You are an approver: you can approve, publish and roll back releases."
            : "You can stage and review proposals. Only the approvers named in the PLAN_APPROVERS setting approve, publish or roll back a release, so those controls are turned off for you."}
        </p>
        <p className="text-fg-mid">Publishing a release changes what that audience is served. The first production release waits for Ralph (task 080).</p>
      </section>

      {sections.map((s) => (
        <section key={s.audience} id={`audience-${s.audience}`} aria-labelledby={`h-${s.audience}`} className="space-y-6">
          <div className="border-b border-line pb-2">
            <h2 id={`h-${s.audience}`} className="text-xl font-semibold">
              {AUDIENCE_LABELS[s.audience]} <span className="text-sm font-normal text-fg-mid">({s.audience})</span>
            </h2>
          </div>

          {s.readError ? (
            <p role="alert" className="text-sm text-[#8b2525]">
              {s.readError}
            </p>
          ) : (
            <>
              <CurrentRelease release={s.current} model={s.currentModel} />
              <History pointer={s.pointer} />

              {s.publishable.length || s.current?.supersedes ? (
                <div className="space-y-4">
                  <h3 className="text-base font-semibold">Publish or roll back</h3>
                  {s.publishable.map(({ id, older, model }) => (
                    <form key={id} action={publishReleaseAction} className="max-w-xl space-y-3 rounded-lg border border-line p-4 text-sm">
                      <Hidden program={campaign.slug} audience={s.audience} />
                      <input type="hidden" name="releaseId" value={id} />
                      <p>
                        Release <span className="font-mono">{id}</span>
                        {model ? `, model ${model},` : ""} is stored and not published for this audience.
                      </p>
                      {older && s.current ? (
                        <p role="note" className="rounded-md border border-warning/60 px-3 py-2 text-[#8a4f00]">
                          This is a rollback. This replaces the newer release {s.current.releaseId}. Investors would go back to{" "}
                          {model ? `model ${model}` : `release ${id}`}.
                        </p>
                      ) : null}
                      <fieldset disabled={!approver} className="space-y-3">
                        <Confirm>
                          {older && s.current
                            ? `I confirm: roll ${s.audience} in ${campaign.name} back from release ${s.current.releaseId} to the older release ${id}. Surfaces serve it at once.`
                            : `I confirm: point ${s.audience} in ${campaign.name} at release ${id}. Surfaces serve it at once.`}
                        </Confirm>
                        <button type="submit" className={older ? quiet : button}>
                          {older ? `Roll back to ${id}` : `Publish ${id}`}
                        </button>
                      </fieldset>
                      {!approver ? <Reason /> : null}
                    </form>
                  ))}
                  {s.current?.supersedes ? (
                    <form action={rollbackReleaseAction} className="max-w-xl space-y-3 rounded-lg border border-line p-4 text-sm">
                      <Hidden program={campaign.slug} audience={s.audience} />
                      <p>
                        Roll back to <span className="font-mono">{s.current.supersedes}</span>, the release {s.current.releaseId} replaced. Nothing is
                        deleted; {s.current.releaseId} stays stored and can be published again.
                      </p>
                      <fieldset disabled={!approver} className="space-y-3">
                        <Confirm>I confirm: point {s.audience} back at release {s.current.supersedes}.</Confirm>
                        <button type="submit" className={quiet}>
                          Roll back
                        </button>
                      </fieldset>
                      {!approver ? <Reason /> : null}
                    </form>
                  ) : null}
                </div>
              ) : null}

              <div className="space-y-4">
                <h3 className="text-base font-semibold">Propose a release</h3>
                <form method="get" action={`${PATH}#audience-${s.audience}`} className="max-w-xl space-y-3 rounded-lg border border-line p-4 text-sm">
                  <input type="hidden" name="program" value={campaign.slug} />
                  <input type="hidden" name="audience" value={s.audience} />
                  <fieldset className="space-y-2">
                    <legend className="font-medium">Snapshot</legend>
                    {SNAPSHOT_SOURCES.map((src) => (
                      <label key={src} className="flex items-start gap-2">
                        <input type="radio" name="source" value={src} defaultChecked={(s.source || "served") === src} className="mt-1" />
                        <span>
                          {SOURCE_LABELS[src].title}
                          <span className="block text-fg-mid">{SOURCE_LABELS[src].help}</span>
                        </span>
                      </label>
                    ))}
                  </fieldset>
                  <label className="block font-medium">
                    Snapshot id (stored or shared only)
                    <input name="ref" defaultValue={s.ref} className={field} maxLength={100} autoComplete="off" />
                  </label>
                  <button type="submit" className={quiet}>
                    Stage proposal
                  </button>
                  <p className="text-fg-mid">Staging only reads. Nothing is stored until an approver approves.</p>
                </form>
                {s.stageError ? (
                  <p role="alert" className="text-sm text-[#8b2525]">
                    {s.stageError}
                  </p>
                ) : null}
                {s.staged ? <Staged program={campaign.slug} audience={s.audience} source={s.source} sref={s.ref} staged={s.staged} approver={approver} /> : null}
              </div>
            </>
          )}
        </section>
      ))}
    </article>
  );
}

/** The model a release's snapshot was made from, as people read it; empty when it cannot be told. */
async function modelOf(deps: ReleaseDeps, program: string, snapshotId: string): Promise<string> {
  const record = await readStoredSnapshot(deps, program, snapshotId).catch(() => null);
  const p = pinnedSnapshot(snapshotId, record);
  return p.version ? versionText({ version: p.version, modelVersion: p.modelVersion }) : "";
}

function Hidden({ program, audience }: { program: string; audience: Audience }) {
  return (
    <>
      <input type="hidden" name="program" value={program} />
      <input type="hidden" name="audience" value={audience} />
    </>
  );
}

function Confirm({ children }: { children: ReactNode }) {
  return (
    <label className="flex items-start gap-2">
      <input type="checkbox" name="confirm" value="yes" required className="mt-1 h-4 w-4" />
      <span>{children}</span>
    </label>
  );
}

function Reason() {
  return <p className="text-fg-mid">Turned off: only the approvers named in PLAN_APPROVERS approve, publish and roll back releases.</p>;
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[10rem_1fr] gap-2">
      <dt className="text-fg-mid">{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

function ManifestTable({ rows, caption }: { rows: Release["exhibits"]; caption: string }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead className="text-fg-mid">
          <tr>
            <th className="py-1 pr-4 font-medium">Exhibit</th>
            <th className="py-1 pr-4 font-medium">Version</th>
            <th className="py-1 pr-4 font-medium">Variant</th>
            <th className="py-1 pr-4 font-medium">Renderer</th>
            <th className="py-1 pr-4 font-medium">Consumer</th>
            <th className="py-1 pr-4 font-medium">Surface</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((e) => (
            <tr key={`${e.consumer}|${e.exhibitId}|${e.variant}`} className="border-t border-line">
              <td className="py-1 pr-4 font-mono">{e.exhibitId}</td>
              <td className="py-1 pr-4">v{e.version}</td>
              <td className="py-1 pr-4">{e.variant}</td>
              <td className="py-1 pr-4">v{e.rendererVersion}</td>
              <td className="py-1 pr-4 font-mono">{e.consumer}</td>
              <td className="py-1 pr-4">{SURFACE.get(e.consumer) ?? "unknown"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function CurrentRelease({ release, model }: { release: Release | null; model: string }) {
  if (!release) return <EmptyState title="Nothing published">This audience has no release yet. Surfaces follow the rule from before releases.</EmptyState>;
  return (
    <div className="space-y-3">
      <h3 className="text-base font-semibold">
        Current release <Badge tone="blue">Published</Badge>
      </h3>
      <dl className="space-y-1 text-sm">
        <Row label="Release">
          <span className="font-mono">{release.releaseId}</span>
        </Row>
        <Row label="Model">{model || "Not recorded"}</Row>
        <Row label="Snapshot">
          <span className="font-mono">{release.snapshotId}</span> <span className="text-fg-mid">output {short(release.outputHash)}</span>
        </Row>
        <Row label="Approved">
          {release.approvedBy}, {formatWhen(release.approvedAt)}
        </Row>
        <Row label="Published">{formatWhen(release.publishedAt)}</Row>
        <Row label="Supersedes">{release.supersedes ? <span className="font-mono">{release.supersedes}</span> : "Nothing (first release)"}</Row>
        <Row label="Rationale">{release.rationale}</Row>
        <Row label="Changed parameters">{release.changedParameters.length ? release.changedParameters.join(", ") : "None recorded"}</Row>
      </dl>
      <ManifestTable rows={release.exhibits} caption="Exhibits the current release pins" />
    </div>
  );
}

function History({ pointer }: { pointer: ReleasePointer | null }) {
  if (!pointer?.history.length) return null;
  return (
    <div className="space-y-2">
      <h3 className="text-base font-semibold">Pointer history</h3>
      <table className="w-full text-left text-sm">
        <caption className="sr-only">Every publish and rollback for this audience, newest first</caption>
        <thead className="text-fg-mid">
          <tr>
            <th className="py-1 pr-4 font-medium">When</th>
            <th className="py-1 pr-4 font-medium">Action</th>
            <th className="py-1 pr-4 font-medium">From</th>
            <th className="py-1 pr-4 font-medium">To</th>
            <th className="py-1 pr-4 font-medium">By</th>
          </tr>
        </thead>
        <tbody>
          {[...pointer.history].reverse().map((h, i) => (
            <tr key={`${h.at}-${i}`} className="border-t border-line">
              <td className="py-1 pr-4">{formatWhen(h.at)}</td>
              <td className="py-1 pr-4">{h.action === "publish" ? "Published" : "Rolled back"}</td>
              <td className="py-1 pr-4 font-mono">{h.from ?? "none"}</td>
              <td className="py-1 pr-4 font-mono">{h.releaseId}</td>
              <td className="py-1 pr-4">{h.by}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Staged({
  program,
  audience,
  source,
  sref,
  staged,
  approver,
}: {
  program: string;
  audience: Audience;
  source: string;
  sref: string;
  staged: { proposal: Proposal; snapshot: StagedSnapshot };
  approver: boolean;
}) {
  const p = staged.proposal;
  return (
    <div className="space-y-4 rounded-lg border border-spaarke-blue/40 p-4 text-sm">
      <h4 className="text-base font-semibold">
        Staged proposal <Badge tone="amber">Not stored</Badge>
      </h4>
      <dl className="space-y-1">
        <Row label="Snapshot">
          <span className="font-mono">{p.snapshot.snapshotId}</span> <span className="text-fg-mid">{staged.snapshot.label}</span>
        </Row>
        <Row label="Hashes">
          <span className="text-fg-mid">
            input {short(p.snapshot.inputHash)}, output {short(p.snapshot.outputHash)}
          </span>
        </Row>
        <Row label="Supersedes">{p.supersedes ? <span className="font-mono">{p.supersedes}</span> : "Nothing (first release)"}</Row>
      </dl>
      <div className="space-y-2">
        <h5 className="font-semibold">Against the current release</h5>
        <p>{p.diff.text}</p>
        {p.diff.changedParameters.length ? (
          <p>
            Changed parameters: <span className="font-mono">{p.diff.changedParameters.join(", ")}</span>
          </p>
        ) : null}
        {!p.diff.firstRelease && p.diff.exhibitVersionChanges.length ? (
          <ul className="list-disc pl-5">
            {p.diff.exhibitVersionChanges.map((c) => (
              <li key={`${c.consumer}|${c.exhibitId}`}>
                <span className="font-mono">{c.exhibitId}</span> for <span className="font-mono">{c.consumer}</span>: {c.from === null ? "new" : `v${c.from}`} to v{c.to}
              </li>
            ))}
          </ul>
        ) : null}
      </div>
      <div className="space-y-2">
        <h5 className="font-semibold">Affected exhibits and consumers</h5>
        {p.affected.consumers.length ? (
          <ul className="list-disc pl-5">
            {p.affected.consumers.map((c) => (
              <li key={c.consumerId}>
                <span className="font-mono">{c.consumerId}</span>: {c.surface}, {c.variant} of <span className="font-mono">{c.exhibitId}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-fg-mid">No exhibit this audience sees depends on the changed parameters.</p>
        )}
      </div>
      <div className="space-y-2">
        <h5 className="font-semibold">Manifest</h5>
        <p className="text-fg-mid">Every consumer this audience has, at the exhibit versions the release would pin.</p>
        <ManifestTable rows={p.manifest} caption="Exhibits the proposed release would pin" />
      </div>

      <form action={approveReleaseAction} className="space-y-3 border-t border-line pt-4">
        <Hidden program={program} audience={audience} />
        <input type="hidden" name="source" value={source} />
        <input type="hidden" name="ref" value={sref} />
        <input type="hidden" name="outputHash" value={p.snapshot.outputHash} />
        <input type="hidden" name="supersedes" value={p.supersedes ?? ""} />
        <fieldset disabled={!approver} className="space-y-3">
          <label className="block font-medium">
            Release id
            <input name="releaseId" defaultValue={newReleaseId(audience)} pattern="[a-z0-9][a-z0-9\-]{0,62}" required className={field} />
          </label>
          <label className="block font-medium">
            Rationale
            <textarea name="rationale" required maxLength={2000} rows={3} className={field} placeholder="Why this release, and what changed" />
          </label>
          <Confirm>I confirm: approve and store this release. It cannot be changed once stored. It is not published until you publish it.</Confirm>
          <button type="submit" className={button}>
            Approve and store
          </button>
        </fieldset>
        {!approver ? <Reason /> : null}
      </form>
    </div>
  );
}
