import Link from "next/link";
import { notFound } from "next/navigation";
import { canSeeInvestor, requireAdmin } from "@/lib/market/auth";
import { isMarketConfigured } from "@/lib/market/tables";
import {
  DASH_STAGES,
  loadDashboard,
  lookWindow,
  STAGE_LABELS,
  summaryFacts,
  TYPE_LABELS,
  type DashEngagement,
  type Dashboard,
  type Todo,
} from "@/lib/engagement/dashboard";
import { writeSummary } from "@/lib/engagement/dashboard-summary";
import { Badge } from "@/components/admin/Badge";
import { DataTable, type Column } from "@/components/admin/DataTable";
import { EmptyState } from "@/components/admin/EmptyState";
import { formatDay, formatWhen } from "@/components/admin/format";

export const dynamic = "force-dynamic";

/**
 * The engagement dashboard (Engagement Method FR-42, task 033): staff with the
 * investor role only; anyone else gets a 404. Pipeline, recent activity as
 * counts and topics, to-dos, and fit and interest, with a short summary of
 * what changed since this person last looked. No transcripts, scenario
 * figures or fit answers appear here.
 */

const SORTS = {
  recent: { label: "Latest activity", by: (e: DashEngagement) => e.lastActivity ?? "" },
  fit: { label: "Fit score", by: (e: DashEngagement) => e.fit?.score ?? -1 },
  visits: { label: "Visit days", by: (e: DashEngagement) => e.signals.visitDays },
  questions: { label: "Questions", by: (e: DashEngagement) => e.signals.questions },
  lab: { label: "Lab use", by: (e: DashEngagement) => (e.signals.lab ? e.signals.lab.workingCopies + 2 * e.signals.lab.shared : 0) },
  stage: { label: "Stage", by: (e: DashEngagement) => DASH_STAGES.indexOf(e.stage) },
} as const;
type SortKey = keyof typeof SORTS;

function sortRows(rows: DashEngagement[], key: SortKey): DashEngagement[] {
  const by = SORTS[key].by;
  return [...rows].sort((a, b) => {
    const x = by(a);
    const y = by(b);
    return x === y ? a.name.localeCompare(b.name) : x < y ? 1 : -1;
  });
}

const TODO_LABELS: Record<Todo["kind"], string> = {
  followup: "Follow-up",
  question: "Question for Ralph",
  access: "Access request",
  material: "Material",
  meeting: "Meeting",
};

function interest(e: DashEngagement): string[] {
  const s = e.signals;
  const out: string[] = [];
  if (s.visitDays > 1) out.push(`Returned on ${s.visitDays} days`);
  if (s.diligence) out.push("Diligence open");
  if (s.lab?.shared) out.push(`Shared ${s.lab.shared} scenario${s.lab.shared === 1 ? "" : "s"}`);
  else if (s.lab?.workingCopies) out.push("Used the lab");
  if (s.questions) out.push(`${s.questions} question${s.questions === 1 ? "" : "s"}`);
  if (s.connector) out.push("Own AI connected");
  return out;
}

const ENGAGEMENT_COLUMNS: Column<DashEngagement>[] = [
  {
    key: "name",
    header: "Engagement",
    cell: (e) => (
      <div className="min-w-0 [overflow-wrap:anywhere]">
        <div className="font-medium">{e.name}</div>
        <div className="text-xs text-fg-mid">
          {TYPE_LABELS[e.type]} · {e.programName}
        </div>
        <div className="text-xs text-fg-mid">
          {e.people.slice(0, 4).map((p, i) => (
            <span key={p.contactId}>
              {i ? ", " : ""}
              <Link href={`/admin/contacts/${p.contactId}`} className="hover:underline">
                {p.name}
              </Link>
            </span>
          ))}
          {e.people.length > 4 ? ` +${e.people.length - 4}` : ""}
        </div>
        <div className="mt-1 sm:hidden">
          <Badge tone={e.stage === "invited" ? "neutral" : "blue"}>{STAGE_LABELS[e.stage]}</Badge>
        </div>
      </div>
    ),
  },
  {
    key: "stage",
    header: "Stage",
    className: "hidden sm:table-cell",
    cell: (e) => (
      <div className="space-y-1">
        <Badge tone={e.stage === "invited" ? "neutral" : "blue"}>{STAGE_LABELS[e.stage]}</Badge>
        {e.disposition ? <div className="text-xs text-fg-mid">{e.disposition}</div> : null}
      </div>
    ),
  },
  {
    key: "fit",
    header: "Fit",
    cell: (e) => (e.fit ? <span className="whitespace-nowrap">{e.fit.score} · {e.fit.name}</span> : <span className="text-fg-low">Not yet</span>),
  },
  {
    key: "interest",
    header: "Interest",
    className: "hidden md:table-cell",
    cell: (e) => {
      const list = interest(e);
      return list.length ? <div className="text-xs">{list.join(" · ")}</div> : <span className="text-xs text-fg-low">No signals yet</span>;
    },
  },
  {
    key: "last",
    header: "Last activity",
    className: "hidden lg:table-cell",
    cell: (e) => (
      <div className="text-xs">
        <div className="whitespace-nowrap">{e.lastActivity ? formatWhen(e.lastActivity) : "None"}</div>
        {e.nextMeeting ? <div className="whitespace-nowrap text-fg-mid">Meets {formatDay(e.nextMeeting)}</div> : null}
      </div>
    ),
  },
];

/**
 * The summary is awaited with the rest of the page, never streamed: Azure
 * Static Web Apps' Next.js hosting answers a streamed page with "Backend call
 * failure" (Ralph saw it, 2026-12-09). It waits at most eight seconds, then
 * the page shows the counts alone.
 */
const SUMMARY_WAIT_MS = 8_000;

async function summaryText(data: Dashboard): Promise<string | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), SUMMARY_WAIT_MS);
  });
  try {
    return await Promise.race([writeSummary(summaryFacts(data)), late]);
  } finally {
    clearTimeout(timer);
  }
}

function Summary({ text }: { text: string | null }) {
  if (!text) return <p className="text-sm text-fg-mid">The summary is not available right now; the counts below are current.</p>;
  return <p className="text-[15px] leading-relaxed">{text}</p>;
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border border-line bg-surface p-3">
      <div className="text-2xl font-semibold tabular-nums">{value}</div>
      <div className="text-xs text-fg-mid">{label}</div>
    </div>
  );
}

export default async function EngagementDashboard({ searchParams }: { searchParams: Promise<{ sort?: string }> }) {
  const access = await requireAdmin("/admin/engagements");
  if (access.status !== "ok") return null;
  // Staff with the investor role only; anyone else sees nothing here.
  if (!canSeeInvestor(access.principal)) notFound();
  if (!isMarketConfigured()) {
    return <EmptyState title="Storage is not configured">Set STORAGE_ACCOUNT_CONNECTION to read the engagement records.</EmptyState>;
  }
  const sortParam = (await searchParams).sort;
  const sort: SortKey = sortParam && sortParam in SORTS ? (sortParam as SortKey) : "recent";
  const since = await lookWindow(access.principal.userId);
  const data = await loadDashboard(access.principal.roles, since);
  const summary = await summaryText(data);
  const rows = sortRows(data.engagements, sort);
  const a = data.activity;

  return (
    <section className="space-y-10">
      <div>
        <h1 className="text-2xl font-semibold">Engagements</h1>
        <p className="mt-1 text-sm text-fg-mid">Since you last looked, {formatWhen(data.since)}.</p>
      </div>

      <section aria-labelledby="dash-summary" className="rounded-lg border border-line bg-surface p-4">
        <h2 id="dash-summary" className="text-sm font-medium text-fg-mid">
          What changed
        </h2>
        <div className="mt-2">
          <Summary text={summary} />
        </div>
      </section>

      <div>
        <h2 className="text-lg font-semibold">Pipeline</h2>
        <div className="mt-3 overflow-x-auto rounded-lg border border-line">
          <table className="w-full border-collapse text-left text-sm">
            <caption className="sr-only">Engagements by stage and type</caption>
            <thead className="bg-surface-2 text-xs uppercase tracking-wide text-fg-mid">
              <tr>
                <th scope="col" className="px-3 py-2 font-medium">
                  Stage
                </th>
                {(["investor", "member", "corporate"] as const).map((t) => (
                  <th key={t} scope="col" className="px-3 py-2 text-right font-medium">
                    {TYPE_LABELS[t]}
                  </th>
                ))}
                <th scope="col" className="px-3 py-2 text-right font-medium">
                  Total
                </th>
              </tr>
            </thead>
            <tbody>
              {data.pipeline.map((p) => (
                <tr key={p.stage} className="border-t border-line">
                  <th scope="row" className="px-3 py-2 font-medium">
                    {STAGE_LABELS[p.stage]}
                  </th>
                  {(["investor", "member", "corporate"] as const).map((t) => (
                    <td key={t} className="px-3 py-2 text-right tabular-nums">
                      {p.byType[t]}
                    </td>
                  ))}
                  <td className="px-3 py-2 text-right font-medium tabular-nums">{p.total}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div>
        <h2 className="text-lg font-semibold">Recent activity</h2>
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat label="Visits" value={a.visits} />
          <Stat label="Views opened" value={a.views} />
          <Stat label="Questions to the assistant" value={a.questions} />
          <Stat label="Fit answers" value={a.fitAnswers} />
          <Stat label="Lab scenarios changed" value={a.labChanged} />
          <Stat label="Scenarios shared" value={a.shared} />
          <Stat label="Meeting events" value={a.meetings} />
          <Stat label="Own AI connector uses" value={a.connector} />
        </div>
        <h3 className="mt-5 text-sm font-medium">Question topics</h3>
        {data.topics.length ? (
          <ul className="mt-2 flex flex-wrap gap-2">
            {data.topics.map((t) => (
              <li key={t.id} className="rounded-full border border-line bg-surface px-3 py-1 text-sm">
                {t.label} <span className="text-fg-mid tabular-nums">{t.count}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-1 text-sm text-fg-mid">No questions in this window.</p>
        )}
      </div>

      <div>
        <h2 className="text-lg font-semibold">
          To-dos{data.todos.length ? <span className="font-normal text-fg-mid"> ({data.todos.length})</span> : null}
        </h2>
        {data.todos.length ? (
          <ul className="mt-3 divide-y divide-line rounded-lg border border-line bg-surface">
            {data.todos.slice(0, 40).map((t, i) => (
              <li key={i} className="flex flex-wrap items-baseline gap-x-3 gap-y-1 p-3 text-sm">
                <Badge tone={t.overdue ? "amber" : "neutral"}>{t.overdue ? "Overdue" : TODO_LABELS[t.kind]}</Badge>
                <Link href={t.href} className="min-w-0 font-medium [overflow-wrap:anywhere] hover:underline">
                  {t.title}
                </Link>
                {t.detail ? <span className="text-fg-mid">{t.detail}</span> : null}
                {t.when ? <span className="ml-auto whitespace-nowrap text-xs text-fg-mid">{t.kind === "meeting" ? formatWhen(t.when) : formatDay(t.when)}</span> : null}
              </li>
            ))}
          </ul>
        ) : (
          <div className="mt-3">
            <EmptyState title="Nothing waiting" />
          </div>
        )}
      </div>

      <div>
        <h2 className="text-lg font-semibold">Fit and interest</h2>
        <nav aria-label="Sort engagements" className="mt-2 flex flex-wrap items-center gap-2 text-sm">
          <span className="text-fg-mid">Sort by</span>
          {(Object.keys(SORTS) as SortKey[]).map((k) => (
            <Link
              key={k}
              href={k === "recent" ? "/admin/engagements" : `/admin/engagements?sort=${k}`}
              aria-current={k === sort ? "true" : undefined}
              className={`rounded-full border px-3 py-1 ${k === sort ? "border-fg bg-fg text-bg" : "border-line hover:border-line-strong"}`}
            >
              {SORTS[k].label}
            </Link>
          ))}
        </nav>
        <div className="mt-3">
          {rows.length ? (
            <DataTable rows={rows} columns={ENGAGEMENT_COLUMNS} rowKey={(e) => `${e.programSlug}:${e.id}`} caption={`Engagements, sorted by ${SORTS[sort].label.toLowerCase()}`} />
          ) : (
            <EmptyState title="No engagements yet">Engagements appear here once a program has members.</EmptyState>
          )}
        </div>
      </div>
    </section>
  );
}
