import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { canSeeInvestor, requireAdmin } from "@/lib/market/auth";
import { isMarketConfigured } from "@/lib/market/tables";
import { listCampaigns, MEMBER_STATUSES, type MemberStatus } from "@/lib/market/campaigns";
import { campaignResults, filterResults, type Funnel, type ResultRow } from "@/lib/market/results";
import { Badge } from "@/components/admin/Badge";
import { AddMembersForm } from "@/components/admin/AddMembersForm";
import { BulkFollowUpForm } from "@/components/admin/BulkFollowUpForm";
import { todayKey } from "@/lib/market/followups";
import { loadContacts } from "@/lib/market/queries";
import { CampaignForm } from "@/components/admin/CampaignForm";
import { CodesButton } from "@/components/admin/CodesButton";
import { CampaignBrief } from "@/components/admin/CampaignBrief";
import { CampaignLinks } from "@/components/admin/CampaignLinks";
import { audienceOf, campaignBriefState } from "@/lib/market/campaign-brief";
import { codePrefixOf, codesExist } from "@/lib/market/codes";
import { DataTable, type Column } from "@/components/admin/DataTable";
import { EmptyState } from "@/components/admin/EmptyState";
import { FilterBar } from "@/components/admin/FilterBar";
import { RecomputeButton } from "@/components/admin/RecomputeButton";
import { CloseCampaign } from "@/components/admin/CloseCampaign";
import { StatusOverride } from "@/components/admin/StatusOverride";
import { StopSteps } from "@/components/admin/StopSteps";
import { RemoveMember } from "@/components/admin/RemoveMember";
import { CampaignSteps } from "@/components/admin/CampaignSteps";
import { listSteps } from "@/lib/market/steps";
import { listStages, TRIGGER_LABELS } from "@/lib/market/stages";
import { CampaignStages } from "@/components/admin/CampaignStages";
import { campaignFollowUpRows, type DueRow } from "@/lib/market/followup-admin";
import { FollowUpStatus } from "@/components/admin/FollowUpStatus";
import { WriteInOutlook } from "@/components/admin/WriteInOutlook";
import { formatDay, formatWhen, label } from "@/components/admin/format";
import { ArrowLeft20Regular } from "@/components/admin/icons";
import { StageMarks } from "@/components/admin/StageMarks";
import { AccessRequestActions, NewKeyButton, SharedInboxToggle } from "@/components/admin/SharedInbox";
import { listAccessRequests, type AccessRequest } from "@/lib/market/access-requests";
import { campaignPipeline, DONE, filterPipeline, type Pipeline } from "@/lib/market/pipeline";
import { FIT_ANSWERS, TIMING_LABELS } from "@/lib/market/investor-page";
import { FIT_QUESTIONS, QUESTION_NAMES, fitTexts, optionLabel, type FitAnswers } from "@/lib/market/investor-answers";
import { MATRIX_NAMES } from "@/lib/engagement/fit-score";
import { EngagementsSection } from "./EngagementsSection";
import { ReleasesSection } from "./ReleasesSection";
import { WorkspaceFeatures } from "@/components/admin/WorkspaceFeatures";
import { ModelWorkbook } from "@/components/admin/ModelWorkbook";
import { CopyInvestorSetup } from "@/components/admin/CopyInvestorSetup";
import { isStaffTestCampaign, syncTargets } from "@/lib/market/investor-setup-copy";
import { currentSet } from "@/lib/scenario/assumption-sets";
import { canApprove } from "@/lib/plan/approval";
import { campaignFeatures } from "@/lib/engagement/features";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Campaign" };

type SearchParams = Record<string, string | string[] | undefined>;

function one(params: SearchParams, name: string, max = 100): string | undefined {
  const v = params[name];
  const s = (Array.isArray(v) ? v[0] : v)?.trim();
  return s ? s.slice(0, max) : undefined;
}

const STAGES: { key: keyof Funnel; label: string; hint?: string }[] = [
  { key: "members", label: "Members" },
  { key: "sent", label: "Sent" },
  { key: "delivered", label: "Delivered", hint: "Sent, less bounces" },
  { key: "engaged", label: "Engaged", hint: "Read the brief, clicked or sent a lead form" },
  { key: "replied", label: "Replied" },
  { key: "meeting", label: "Meeting" },
];

function FunnelTiles({ funnel }: { funnel: Funnel }) {
  return (
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
      {STAGES.map((s) => (
        <div key={s.key} className="rounded-lg border border-line bg-surface p-3">
          <dt className="text-xs text-fg-mid">{s.label}</dt>
          <dd className="mt-1 text-2xl font-semibold tabular-nums">{funnel[s.key]}</dd>
          {s.hint ? <dd className="text-xs text-fg-low">{s.hint}</dd> : null}
        </div>
      ))}
    </dl>
  );
}

const FIT_SHORT: Record<(typeof FIT_ANSWERS)[number], string> = { yes: "Fits", possibly: "Possibly", no: "Not at this level" };

/** Counts by stage for a raise campaign (investor raise FR-24); each count filters the member list. */
function PipelineTiles({ pipeline, base, current }: { pipeline: Pipeline; base: string; current?: string }) {
  const tile = (key: string, name: string, at: number, hint: string, spaarke = false) => (
    <li key={key}>
      <Link
        href={current === key ? `${base}#members` : `${base}?stage=${encodeURIComponent(key)}#members`}
        aria-current={current === key ? "true" : undefined}
        className={`block h-full rounded-lg border p-3 hover:border-fg ${current === key ? "border-spaarke-blue" : "border-line"} ${spaarke ? "bg-surface-2" : "bg-surface"}`}
      >
        <span className="block text-xs text-fg-mid [overflow-wrap:anywhere]">{name}</span>
        <span className="mt-1 block text-2xl font-semibold tabular-nums">{at}</span>
        <span className="block text-xs text-fg-low">{hint}</span>
      </Link>
    </li>
  );
  return (
    <div className="space-y-3">
      <ol className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {pipeline.stages.map((s) => tile(s.id, s.name, s.at, `${s.reached} reached`, s.audience === "spaarke"))}
        {tile(DONE, "Done", pipeline.done, "Every stage done")}
      </ol>
      <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-fg-mid">
        {FIT_ANSWERS.map((f) => (
          <Link key={f} href={`${base}?fit=${f}#members`} className="hover:underline">
            {FIT_SHORT[f]}: <span className="tabular-nums">{pipeline.fit[f]}</span>
          </Link>
        ))}
        <Link href={`${base}?notnow=1#members`} className="hover:underline">
          Not right now: <span className="tabular-nums">{pipeline.notNow}</span>
        </Link>
        <Link href={`${base}?moreinfo=1#members`} className="hover:underline">
          More information to answer: <span className="tabular-nums">{pipeline.moreInfoOpen}</span>
        </Link>
      </p>
    </div>
  );
}

const FIT_NAMES = QUESTION_NAMES;
const FIT_TEXTS = fitTexts("");

/** A member's questionnaire answers, folded, for Ralph (Engagement Method FR-23, FR-24). */
function FitAnswerList({ answers }: { answers: FitAnswers }) {
  const rows = FIT_QUESTIONS.flatMap((q) => {
    const v = answers[q];
    const shown = Array.isArray(v) ? v.map((o) => optionLabel(FIT_TEXTS, q, o)).join(", ") : v ? optionLabel(FIT_TEXTS, q, v) : "";
    return shown ? [[FIT_NAMES[q], shown] as const] : [];
  });
  if (!rows.length && !answers.comments) return null;
  return (
    <details className="text-xs">
      <summary className="cursor-pointer text-fg-mid hover:underline">Fit answers ({rows.length} of {FIT_QUESTIONS.length})</summary>
      <dl className="mt-1 space-y-0.5">
        {rows.map(([k, v]) => (
          <div key={k}>
            <dt className="inline font-medium">{k}: </dt>
            <dd className="inline text-fg-mid">{v}</dd>
          </div>
        ))}
        {answers.comments ? (
          <div>
            <dt className="inline font-medium">Comments: </dt>
            <dd className="inline whitespace-pre-line text-fg-mid [overflow-wrap:anywhere]">{answers.comments}</dd>
          </div>
        ) : null}
      </dl>
    </details>
  );
}

function stageColumn(slug: string, pipeline: Pipeline, names: Map<string, string>): Column<ResultRow> {
  return {
    key: "stage",
    header: "Stage",
    cell: (r) => {
      const m = pipeline.byContact.get(r.contactId);
      if (!m) return null;
      return (
        <div className="flex flex-col items-start gap-1">
          <span className="font-medium">{m.currentName}</span>
          <span className="flex flex-wrap gap-1">
            {m.sharedInbox ? <Badge tone="neutral">Shared inbox</Badge> : null}
            {m.fit ? <Badge tone={m.fit === "no" ? "neutral" : "blue"}>{FIT_SHORT[m.fit]}</Badge> : null}
            {m.timing ? <Badge tone="neutral">Decides: {TIMING_LABELS[m.timing].toLowerCase()}</Badge> : null}
            {m.fitScore ? (
              <Badge tone={m.fitScore.band === "strong" || m.fitScore.band === "promising" ? "blue" : "neutral"}>
                Fit {m.fitScore.score} ({m.fitScore.coverage}% answered): {m.fitScore.name}
                {m.fitScore.matrix ? `, ${MATRIX_NAMES[m.fitScore.matrix].toLowerCase()}` : ""}
              </Badge>
            ) : null}
            {m.notNow ? <Badge tone="amber">Not right now</Badge> : null}
            {m.moreInfoOpen ? <Badge tone="amber">More info asked</Badge> : null}
          </span>
          {m.answers ? <FitAnswerList answers={m.answers} /> : null}
          {m.referredBy ? (
            <span className="text-xs text-fg-mid">
              Referred by{" "}
              <Link href={`/admin/contacts/${m.referredBy}`} className="hover:underline">
                {names.get(m.referredBy) ?? "a contact"}
              </Link>
            </span>
          ) : null}
          {m.sharedInbox ? null : (
            <StageMarks slug={slug} contactId={r.contactId} who={r.contactName || r.contactEmail} marks={m.marks} />
          )}
          <SharedInboxToggle slug={slug} contactId={r.contactId} shared={m.sharedInbox} who={r.contactName || r.contactEmail} />
          <NewKeyButton slug={slug} contactId={r.contactId} who={r.contactName || r.contactEmail} />
        </div>
      );
    },
  };
}

function columns(slug: string, campaignName: string, stage?: Column<ResultRow>): Column<ResultRow>[] {
  return [
    {
      key: "contact",
      header: "Member",
      cell: (r) => (
        <div className="min-w-0 [overflow-wrap:anywhere]">
          <div className="flex flex-wrap items-center gap-2">
            <Link href={`/admin/contacts/${r.contactId}`} className="font-medium hover:underline">
              {r.contactName || r.contactEmail}
            </Link>
            {r.contactVisibility === "investor" ? <Badge tone="amber">Investor only</Badge> : null}
          </div>
          {r.contactName ? <div className="text-xs text-fg-mid">{r.contactEmail}</div> : null}
          {r.code ? <div className="font-mono text-xs text-fg-mid sm:hidden">{r.code}</div> : null}
          {r.group ? <div className="text-xs text-fg-mid sm:hidden">{r.group}</div> : null}
          <div className="text-xs text-fg-mid md:hidden">{formatDay(r.lastActivityAt)}</div>
        </div>
      ),
    },
    ...(stage ? [stage] : []),
    {
      key: "code",
      header: "Code",
      className: "hidden sm:table-cell",
      cell: (r) => <span className="whitespace-nowrap font-mono text-xs">{r.code ?? ""}</span>,
    },
    {
      key: "group",
      header: "Group",
      className: "hidden sm:table-cell",
      cell: (r) => (
        <div>
          {r.group ?? ""}
          {r.templateLabel ? <div className="text-xs text-fg-mid">{r.templateLabel}</div> : null}
        </div>
      ),
    },
    {
      key: "last",
      header: "Last activity",
      className: "hidden md:table-cell",
      cell: (r) => <span className="whitespace-nowrap">{formatWhen(r.lastActivityAt)}</span>,
    },
    {
      key: "status",
      header: "Status",
      cell: (r) => (
        <div className="flex flex-col items-start gap-1">
          <span className="flex flex-wrap items-center gap-1">
            <Badge tone={r.statusOverride ? "amber" : "blue"}>{label(r.effective)}</Badge>
            {r.statusOverride ? <span className="text-xs text-fg-mid">set by hand</span> : null}
          </span>
          <StatusOverride
            key={r.statusOverride ?? "derived"}
            slug={slug}
            contactId={r.contactId}
            derived={r.status}
            override={r.statusOverride}
            who={r.contactName || r.contactEmail}
          />
          <StopSteps
            slug={slug}
            contactId={r.contactId}
            stopped={Boolean(r.stopSteps)}
            who={r.contactName || r.contactEmail}
          />
          <RemoveMember slug={slug} contactId={r.contactId} who={r.contactName || r.contactEmail} campaignName={campaignName} />
        </div>
      ),
    },
  ];
}

const FOLLOWUP_COLUMNS: Column<DueRow>[] = [
  {
    key: "due",
    header: "Due",
    cell: (f) => (
      <span className="flex flex-wrap items-center gap-1 whitespace-nowrap">
        {formatDay(`${f.dueDate}T12:00:00Z`)}
        {f.overdue ? <Badge tone="amber">Overdue</Badge> : null}
      </span>
    ),
  },
  {
    key: "what",
    header: "Follow-up",
    cell: (f) => (
      <div className="min-w-0 [overflow-wrap:anywhere]">
        <div className="font-medium">{f.title}</div>
        <div className="text-xs text-fg-mid">
          <Link href={`/admin/contacts/${f.contactId}`} className="hover:underline">
            {f.contactName || f.contactEmail}
          </Link>
        </div>
        <div className="mt-1">
          <WriteInOutlook email={f.contactEmail} title={f.title} who={f.contactName || f.contactEmail} />
        </div>
      </div>
    ),
  },
  {
    key: "status",
    header: "Status",
    cell: (f) => <FollowUpStatus key={f.status} contactId={f.contactId} id={f.id} status={f.status} title={f.title} />,
  },
];

function dates(start?: string, end?: string): string {
  const day = (d?: string) => (d ? formatDay(`${d}T12:00:00Z`) : "");
  if (start && end) return `${day(start)} to ${day(end)}`;
  if (start) return `From ${day(start)}`;
  if (end) return `Until ${day(end)}`;
  return "No dates set";
}

export default async function CampaignPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<SearchParams>;
}) {
  const { slug } = await params;
  const access = await requireAdmin(`/admin/campaigns/${encodeURIComponent(slug)}`);
  if (access.status !== "ok") return null;
  const { principal } = access;
  if (!isMarketConfigured()) notFound();

  // A campaign the user may not see is "not found", so the page does not reveal it exists.
  const results = await campaignResults(slug, principal.roles);
  if (!results) notFound();
  const { campaign, funnel, rows, groups } = results;
  // Contact tags, for picking members for bulk follow-ups.
  const tagsOf = new Map((await loadContacts(principal.roles)).map((c) => [c.id, c.tags]));
  const bulkMembers = rows.map((r) => ({ status: r.effective, group: r.group, tags: tagsOf.get(r.contactId) ?? [] }));
  const memberTags = [...new Set(bulkMembers.flatMap((m) => m.tags))].sort((a, b) => a.localeCompare(b));
  // Codes (phase 2 FR-03): the count follows the visibility filter, like the rows.
  const uncoded = rows.filter((r) => !r.code).length;
  const codePrefix = codePrefixOf(campaign);
  const codePrefixFixed = await codesExist(campaign.slug);
  // The brief (phase 2 FR-04): counts follow the visibility filter too.
  const brief = await campaignBriefState(campaign.slug);
  const codedRows = rows.filter((r) => r.code);
  const briefLinks = codedRows.filter((r) => r.briefLabel && brief.labels.has(r.briefLabel)).length;
  // Follow-up steps (phase 2 FR-09).
  const steps = await listSteps(campaign.slug);
  const stages = campaign.kind === "raise" ? await listStages(campaign.slug) : [];
  // Open follow-ups (phase 2 FR-11), for contacts this user may see.
  const followUps = await campaignFollowUpRows(campaign.slug, principal.roles);

  const sp = await searchParams;
  const q = one(sp, "q", 200);
  const statusParam = one(sp, "status");
  const status = (MEMBER_STATUSES as readonly string[]).includes(statusParam ?? "")
    ? (statusParam as MemberStatus)
    : undefined;
  const group = one(sp, "group");
  // The raise pipeline (investor raise FR-24), for an admin with the investor role.
  const pipeline = campaign.kind === "raise" && canSeeInvestor(principal) ? await campaignPipeline(campaign, rows, stages) : null;
  // The other raise campaigns, for the model publish and Copy investor setup (2026-12-17).
  const raiseCampaigns = pipeline ? (await listCampaigns()).filter((c) => c.kind === "raise") : null;
  // Access requests waiting for approval: shared inboxes (investor raise FR-27) and the sign-in page (FR-30).
  const requests: AccessRequest[] = pipeline ? await listAccessRequests(campaign.slug) : [];
  const stageParam = one(sp, "stage");
  const pf = pipeline
    ? {
        stage: stageParam && (stageParam === DONE || pipeline.stages.some((s) => s.id === stageParam)) ? stageParam : undefined,
        fit: one(sp, "fit"),
        notNow: one(sp, "notnow") === "1",
        moreInfo: one(sp, "moreinfo") === "1",
      }
    : {};
  const byResults = filterResults(rows, { q, status, group });
  const shown = pipeline ? filterPipeline(byResults, pipeline, pf) : byResults;
  const filtered = Boolean(q || status || group || pf.stage || pf.fit || pf.notNow || pf.moreInfo);
  const names = new Map(rows.map((r) => [r.contactId, r.contactName || r.contactEmail]));
  const base = `/admin/campaigns/${campaign.slug}`;

  return (
    <article className="space-y-8">
      <div>
        <Link href="/admin/campaigns" className="inline-flex items-center gap-1 text-sm text-fg-mid hover:underline">
          <ArrowLeft20Regular aria-hidden /> Campaigns
        </Link>
        <h1 className="mt-3 text-2xl font-semibold [overflow-wrap:anywhere]">{campaign.name}</h1>
        <p className="mt-1 text-sm text-fg-mid">
          {label(campaign.kind)} · {dates(campaign.startDate, campaign.endDate)}
          {campaign.utmCampaign ? ` · UTM ${campaign.utmCampaign}` : ""}
        </p>
        {campaign.visibility === "investor" || campaign.closedAt ? (
          <div className="mt-3 flex flex-wrap gap-2">
            {campaign.visibility === "investor" ? <Badge tone="amber">Investor only</Badge> : null}
            {campaign.closedAt ? <Badge tone="neutral">Closed {formatDay(campaign.closedAt)}</Badge> : null}
          </div>
        ) : null}
        {campaign.notes ? (
          <p className="mt-3 max-w-3xl whitespace-pre-line text-sm [overflow-wrap:anywhere]">{campaign.notes}</p>
        ) : null}
        <div className="mt-4 flex flex-wrap gap-2">
          <CampaignForm
            canSetVisibility={canSeeInvestor(principal)}
            campaign={{
              slug: campaign.slug,
              name: campaign.name,
              kind: campaign.kind,
              utmCampaign: campaign.utmCampaign,
              startDate: campaign.startDate,
              endDate: campaign.endDate,
              notes: campaign.notes,
              visibility: campaign.visibility,
              codePrefix,
              codePrefixFixed,
            }}
          />
          <CloseCampaign slug={campaign.slug} closed={Boolean(campaign.closedAt)} />
        </div>
      </div>

      <section aria-labelledby="results" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="results" className="text-lg font-semibold">
            Results
          </h2>
          <span className="flex flex-wrap items-center gap-3 text-xs text-fg-mid">
            {campaign.resultsAt ? <span>Statuses updated {formatWhen(campaign.resultsAt)}</span> : null}
            <RecomputeButton slug={campaign.slug} />
          </span>
        </div>
        <FunnelTiles funnel={funnel} />
        <p className="text-xs text-fg-mid">
          Engaged leaves out mail gateway link scanners: hits in the first 15 minutes after the first one, bursts of clicks,
          and links whose code a gateway rewrote.
        </p>
      </section>

      {pipeline ? (
        <section aria-labelledby="pipeline" className="space-y-3">
          <h2 id="pipeline" className="text-lg font-semibold">
            Pipeline
          </h2>
          <p className="text-sm text-fg-mid">
            Where each member is: the first stage not done yet. Select a count to list those members.
          </p>
          <PipelineTiles pipeline={pipeline} base={base} current={pf.stage} />
        </section>
      ) : null}

      {pipeline ? (
        <section aria-labelledby="workspace" className="space-y-3">
          <h2 id="workspace" className="text-lg font-semibold">
            Investor workspace
          </h2>
          <p className="text-sm text-fg-mid">
            What investors in this campaign see. Hiding the Scenario Lab also hides the Scenario Builder. An engagement below can
            override any of these for its firm. A change applies at each investor&apos;s next page load; the Scenario Lab preview always shows
            everything.
          </p>
          <WorkspaceFeatures level="campaign" slug={campaign.slug} settings={campaignFeatures(campaign.features)} />
        </section>
      ) : null}

      {pipeline ? (
        <section aria-labelledby="model" className="space-y-3">
          <h2 id="model" className="text-lg font-semibold">
            Financial model
          </h2>
          <p className="text-sm text-fg-mid">
            The assumptions behind the Scenario Lab, the reports and the pitch deck. Download the workbook to review the assumptions and the results of
            the Plan, Downside and Upside Cases; upload an edited copy to see every change and its effect, then publish it as a new version.
            {isStaffTestCampaign(campaign.slug)
              ? " This is a staff test campaign, so a publish here stays here."
              : " A publish goes to every open investor campaign, so each batch shows the same model. Staff test campaigns are left alone."}
          </p>
          <ModelWorkbook
            slug={campaign.slug}
            liveVersion={(await currentSet(campaign.slug, "investor-v5"))?.version ?? null}
            mayPublish={canApprove(access.principal)}
            alsoTo={raiseCampaigns ? syncTargets(campaign.slug, raiseCampaigns).map((c) => c.slug) : []}
          />
        </section>
      ) : null}

      {pipeline ? (
        <ReleasesSection campaign={campaign} principal={access.principal} notice={one(sp, "releaseNotice", 500)} error={one(sp, "releaseError", 500)} />
      ) : null}

      {pipeline && raiseCampaigns ? (
        <section aria-labelledby="investor-setup" className="space-y-3">
          <h2 id="investor-setup" className="text-lg font-semibold">
            Investor setup
          </h2>
          <p className="text-sm text-fg-mid">
            Start a new batch from one that is ready. Copy investor setup brings over the model sets, the deck, the photo, the slides and the investor
            texts with their approval. Members, releases, snapshots and scenarios stay where they are.
          </p>
          <CopyInvestorSetup
            slug={campaign.slug}
            sources={raiseCampaigns
              .filter((c) => c.kind === "raise" && c.slug !== campaign.slug)
              .sort((a, b) => a.slug.localeCompare(b.slug))
              .map((c) => ({ slug: c.slug, name: c.name, closed: Boolean(c.closedAt) }))}
            mayCopy={canApprove(access.principal)}
          />
        </section>
      ) : null}

      {pipeline ? <EngagementsSection slug={campaign.slug} names={names} campaign={campaignFeatures(campaign.features)} /> : null}

      <section aria-labelledby="brief" className="space-y-3">
        <h2 id="brief" className="text-lg font-semibold">
          Brief
        </h2>
        <CampaignBrief
          slug={campaign.slug}
          text={brief.text}
          active={brief.active}
          links={briefLinks}
          coded={codedRows.length}
          audience={audienceOf(campaign)}
        />
      </section>

      <section aria-labelledby="links" className="space-y-3">
        <h2 id="links" className="text-lg font-semibold">
          Links
        </h2>
        <p className="text-sm text-fg-mid">
          Each member&apos;s brief, Ask AI and page links carry their code, so a read or a click counts for them. Paste them
          into each email, or export them all.
        </p>
        <CampaignLinks slug={campaign.slug} coded={codedRows.length} />
      </section>

      {pipeline && requests.length ? (
        <section aria-labelledby="requests" className="space-y-3">
          <h2 id="requests" className="text-lg font-semibold">
            Access requests
          </h2>
          <p className="text-sm text-fg-mid">
            People who asked for access on the investor sign-in page and are not at a firm already invited, and people who
            asked from a shared inbox&apos;s link with an address at another organization. Past ten people from one firm or
            inbox, every request waits here too. Approving emails them their own link; declining sends nothing.
          </p>
          <ul className="divide-y divide-line rounded-lg border border-line bg-surface">
            {requests.map((r) => (
              <li key={r.id} className="flex flex-col gap-2 p-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0 [overflow-wrap:anywhere]">
                  <div className="font-medium">{r.name}</div>
                  <div className="text-xs text-fg-mid">{r.email}</div>
                  {r.via === "signin" ? (
                    <>
                      {r.firm ? <div className="text-xs text-fg-mid">{r.firm}</div> : null}
                      {r.note ? <div className="mt-1 whitespace-pre-line text-xs text-fg">{r.note}</div> : null}
                      <div className="text-xs text-fg-mid">
                        From the sign-in page
                        {r.sharedContactId ? (
                          <>
                            {", same firm as "}
                            <Link href={`/admin/contacts/${r.sharedContactId}`} className="hover:underline">
                              {names.get(r.sharedContactId) ?? "a member"}
                            </Link>
                          </>
                        ) : null}
                        {" · "}
                        {r.reason === "limit" ? "Over ten from this firm" : "Not at an invited firm"} · {formatWhen(r.createdAt)}
                      </div>
                    </>
                  ) : (
                    <div className="text-xs text-fg-mid">
                      From the invitation to{" "}
                      <Link href={`/admin/contacts/${r.sharedContactId}`} className="hover:underline">
                        {names.get(r.sharedContactId) ?? "a shared inbox"}
                      </Link>
                      {" · "}
                      {r.reason === "domain" ? "Another organization" : "Over ten from this inbox"} · {formatWhen(r.createdAt)}
                    </div>
                  )}
                </div>
                <AccessRequestActions slug={campaign.slug} id={r.id} who={r.name} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {campaign.kind === "raise" ? (
        <section aria-labelledby="stages" className="space-y-3">
          <h2 id="stages" className="text-lg font-semibold">
            Stages
          </h2>
          <p className="text-sm text-fg-mid">
            The investor stages show on each investor&apos;s page, in this order. Rename or reword them here; a stage switched
            off leaves the page and the pipeline.
          </p>
          {pipeline ? (
            <p className="text-sm">
              <Link href={`${base}/fit-rules`} className="underline">
                Fit score rules
              </Link>
              <span className="text-fg-mid">: how the Investment Fit answers become an assessment (ruleset v2, read only).</span>
              <br />
              <Link href={`${base}/lab`} className="underline">
                Scenario Lab preview
              </Link>
              <span className="text-fg-mid">: the lab as investors see it, plus the staff-only dilution illustration.</span>
            </p>
          ) : null}
          <CampaignStages
            slug={campaign.slug}
            stages={stages.map((s) => ({
              id: s.id,
              name: s.name,
              text: s.text,
              audience: s.audience,
              triggerLabel: TRIGGER_LABELS[s.trigger],
              enabled: s.enabled,
            }))}
          />
        </section>
      ) : null}

      <section aria-labelledby="steps" className="space-y-3">
        <h2 id="steps" className="text-lg font-semibold">
          Follow-up steps
        </h2>
        <p className="text-sm text-fg-mid">
          Each step makes a follow-up when it falls due. Tick Stop steps on a member to leave them out.
        </p>
        <CampaignSteps
          slug={campaign.slug}
          groups={groups}
          steps={steps.map((s) => ({
            id: s.id,
            name: s.name,
            days: s.days,
            anchor: s.anchor,
            audience: s.audience,
            group: s.group,
            enabled: s.enabled,
          }))}
        />
      </section>

      <section aria-labelledby="open-followups" className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="open-followups" className="text-lg font-semibold">
            Open follow-ups
          </h2>
          <p className="text-sm text-fg-mid">{followUps.length}</p>
        </div>
        {followUps.length ? (
          <DataTable rows={followUps} columns={FOLLOWUP_COLUMNS} rowKey={(f) => `${f.contactId}-${f.id}`} caption="Open follow-ups" />
        ) : (
          <p className="text-sm text-fg-mid">None open. Steps and bulk follow-ups for this campaign show here.</p>
        )}
      </section>

      <section aria-labelledby="members" className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="members" className="text-lg font-semibold">
            Members
          </h2>
          <p className="text-sm text-fg-mid">{filtered ? `${shown.length} of ${rows.length}` : rows.length}</p>
        </div>
        <div className="space-y-2">
          <div>
            <AddMembersForm slug={campaign.slug} />
          </div>
          {rows.length ? <CodesButton slug={campaign.slug} uncoded={uncoded} prefix={codePrefix} /> : null}
          {rows.length ? (
            <div>
              <BulkFollowUpForm slug={campaign.slug} members={bulkMembers} groups={groups} tags={memberTags} today={todayKey()} />
            </div>
          ) : null}
        </div>
        {rows.length ? (
          <FilterBar
            action={base}
            q={q}
            searchLabel="Name or email"
            selects={[
              {
                name: "status",
                label: "Status",
                value: status,
                options: MEMBER_STATUSES.map((s) => ({ value: s, label: label(s) })),
              },
              { name: "group", label: "Group", value: group, options: groups.map((g) => ({ value: g, label: g })) },
              ...(pipeline
                ? [
                    {
                      name: "stage",
                      label: "Stage",
                      value: pf.stage,
                      options: [...pipeline.stages.map((s) => ({ value: s.id, label: s.name })), { value: DONE, label: "Done" }],
                    },
                    {
                      name: "fit",
                      label: "Fit answer",
                      value: pf.fit,
                      options: [...FIT_ANSWERS.map((f) => ({ value: f, label: FIT_SHORT[f] })), { value: "none", label: "Not answered" }],
                    },
                    {
                      name: "notnow",
                      label: "Not right now",
                      value: pf.notNow ? "1" : undefined,
                      options: [{ value: "1", label: "Said not right now" }],
                    },
                    {
                      name: "moreinfo",
                      label: "More information",
                      value: pf.moreInfo ? "1" : undefined,
                      options: [{ value: "1", label: "To answer" }],
                    },
                  ]
                : []),
            ]}
          />
        ) : null}
        {shown.length ? (
          <DataTable
            rows={shown}
            columns={columns(campaign.slug, campaign.name, pipeline ? stageColumn(campaign.slug, pipeline, names) : undefined)}
            rowKey={(r) => r.contactId}
            caption="Members"
          />
        ) : (
          <EmptyState title={filtered ? "No members match" : "No members yet"}>
            {filtered ? "Clear a filter to see more." : "Add the contacts this campaign reaches out to."}
          </EmptyState>
        )}
      </section>
    </article>
  );
}
