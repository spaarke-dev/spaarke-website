import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { canSeeInvestor, requireAdmin } from "@/lib/market/auth";
import { listCampaigns } from "@/lib/market/campaigns";
import type { SlideManifest } from "@/lib/market/investor-files";
import { isMarketConfigured } from "@/lib/market/tables";
import { isVisibleTo } from "@/lib/market/visibility";
import { canApprove } from "@/lib/plan/approval";
import { deckMapChoices, KEEP, mapApplies } from "@/lib/reports/deck-map";
import {
  blobDeckStore,
  deckFileName,
  listStagedDecks,
  publishedDeck,
  readDeckManifest,
  readExhibitMap,
  rollbackTarget,
  type DeckPointer,
  type DeckStore,
  type StagedDeck,
} from "@/lib/reports/deck-versions";
import { Badge } from "@/components/admin/Badge";
import { EmptyState } from "@/components/admin/EmptyState";
import { formatWhen } from "@/components/admin/format";
import { publishDeckAction, rollbackDeckAction, saveDeckMapAction } from "./actions";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Pitch deck versions", robots: { index: false, follow: false } };

const PATH = "/admin/reports/deck";
const field = "mt-1 block w-full rounded-md border border-line-strong bg-surface px-3 py-2 text-sm";
const button = "rounded-full bg-black px-4 py-2 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-50";
const quiet = "rounded-full border border-line-strong px-4 py-2 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-50";

type Search = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined): string => (Array.isArray(v) ? (v[0] ?? "") : (v ?? "")).trim();
const short = (h: string) => `${h.slice(0, 12)}...`;

type SignedSlide = { n: number; alt: string; thumb: string | null; full: string | null; appendix?: true };

async function signSlides(store: DeckStore, slug: string, manifest: SlideManifest): Promise<SignedSlide[]> {
  const sign = (file: string) => (store.sign ? store.sign(deckFileName(slug, manifest.version, file), "image/webp") : Promise.resolve(null));
  return Promise.all(manifest.slides.map(async (s) => ({ n: s.n, alt: s.alt, thumb: await sign(s.thumb), full: await sign(s.full), ...(s.appendix ? { appendix: true as const } : {}) })));
}

/**
 * Staff page for the investor deck (Update Pitch Deck, owner decision
 * 2026-12-13): the published version and its history, the slide map (which
 * finance slide each exhibit replaces), and the versions staged from the
 * Scenario Lab preview, each with its slides. Staff save the map; only
 * approvers (PLAN_APPROVERS) publish and roll back. Investors only ever see
 * the version `current.json` names. Admins with the investor role only.
 */
export default async function DeckPage({ searchParams }: { searchParams: Promise<Search> }) {
  const access = await requireAdmin(PATH);
  if (access.status !== "ok") return null;
  if (!canSeeInvestor(access.principal)) notFound();
  const sp = await searchParams;

  const header = (
    <div>
      <p className="text-sm">
        <Link href="/admin/reports/releases" className="text-fg-mid hover:underline">
          Report releases
        </Link>
      </p>
      <h1 className="mt-1 text-2xl font-semibold">Pitch deck versions</h1>
      <p className="mt-2 max-w-3xl text-sm text-fg-mid">
        Update Pitch Deck in the Scenario Lab preview stages a new version of the investor deck: the finance slides mapped below are drawn again from
        that scenario, and every other slide stays as published. Investors keep seeing the published deck until an approver publishes a staged
        version here. Rolling back points the deck at the version before; nothing is deleted.
      </p>
    </div>
  );

  const store = blobDeckStore();
  if (!store || !isMarketConfigured()) {
    return (
      <article className="space-y-8">
        {header}
        <EmptyState title="Storage is not configured">Deck versions are kept in private storage. Set the storage connection setting to use this page.</EmptyState>
      </article>
    );
  }
  const programs = (await listCampaigns()).filter((c) => c.kind === "raise" && isVisibleTo(c, access.principal.roles));
  const campaign = programs.find((c) => c.slug === one(sp.program)) ?? programs[0];
  if (!campaign) {
    return (
      <article className="space-y-8">
        {header}
        <EmptyState title="No raise program">The deck belongs to an investor program. None is visible to you.</EmptyState>
      </article>
    );
  }
  const deps = { store };
  const approver = canApprove(access.principal);
  const notice = one(sp.notice);
  const error = one(sp.error);

  let readError = "";
  let deck: { pointer: DeckPointer; manifest: SlideManifest } | null = null;
  let map: Awaited<ReturnType<typeof readExhibitMap>> = null;
  let staged: StagedDeck[] = [];
  let back: string | null = null;
  try {
    [deck, map, staged, back] = await Promise.all([publishedDeck(deps, campaign.slug), readExhibitMap(deps, campaign.slug), listStagedDecks(deps, campaign.slug), rollbackTarget(deps, campaign.slug)]);
  } catch (err) {
    console.error("[deck] could not read", (err as Error).message);
    readError = "The deck versions could not be read.";
  }
  const slides = deck ? await signSlides(store, campaign.slug, deck.manifest) : [];
  const stagedSlides = await Promise.all(
    staged.slice(0, 10).map(async (r) => {
      const m = await readDeckManifest(deps, campaign.slug, r.version).catch(() => null);
      return { record: r, slides: m ? await signSlides(store, campaign.slug, m) : [] };
    }),
  );
  const choices = deckMapChoices();
  const mapFits = !!(deck && map && mapApplies(map.map, deck.manifest.version));
  const mapped = mapFits ? map!.map.map : {};

  return (
    <article className="space-y-10">
      {header}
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
              Program
              <select name="program" defaultValue={campaign.slug} className={field}>
                {programs.map((p) => (
                  <option key={p.slug} value={p.slug}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
            <button type="submit" className={quiet}>
              Show
            </button>
          </form>
        ) : (
          <p>
            Program: <span className="font-medium">{campaign.name}</span>
          </p>
        )}
        <p className={approver ? "" : "text-fg-mid"}>
          {approver
            ? "You are an approver: you can publish a staged version and roll the deck back."
            : "You can map slides and review staged versions. Only the approvers named in the PLAN_APPROVERS setting publish or roll back the deck, so those controls are turned off for you."}
        </p>
        <p className="text-fg-mid">
          To stage a version, open the{" "}
          <Link href={`/admin/campaigns/${campaign.slug}/lab?edition=v5`} className="underline">
            Scenario Lab preview (investor-v5)
          </Link>
          , set up the scenario and choose Update Pitch Deck.
        </p>
      </section>

      {readError ? (
        <p role="alert" className="text-sm text-[#8b2525]">
          {readError}
        </p>
      ) : !deck ? (
        <EmptyState title="No deck uploaded">Upload the deck slides with scripts/investor-upload.mjs (slides) first. Staging needs a published deck to start from.</EmptyState>
      ) : (
        <>
          <section aria-labelledby="h-published" className="space-y-4">
            <h2 id="h-published" className="border-b border-line pb-2 text-xl font-semibold">
              Published deck <Badge tone="blue">Investors see this</Badge>
            </h2>
            <dl className="space-y-1 text-sm">
              <Row label="Version">
                <span className="font-mono">{deck.manifest.version}</span>
              </Row>
              <Row label="Slides">{deck.manifest.slides.length}</Row>
              <Row label="Published">{deck.pointer.publishedAt ? formatWhen(deck.pointer.publishedAt) : "By the upload script"}</Row>
            </dl>
            <History pointer={deck.pointer} />
            {back ? (
              <form action={rollbackDeckAction} className="max-w-xl space-y-3 rounded-lg border border-line p-4 text-sm">
                <input type="hidden" name="program" value={campaign.slug} />
                <p>
                  Roll back to <span className="font-mono">{back}</span>, the version before. Nothing is deleted; {deck.manifest.version} stays stored and can be
                  published again.
                </p>
                <fieldset disabled={!approver} className="space-y-3">
                  <Confirm>I confirm: point the investor deck back at version {back}.</Confirm>
                  <button type="submit" className={quiet}>
                    Roll back
                  </button>
                </fieldset>
                {!approver ? <Reason /> : null}
              </form>
            ) : null}
          </section>

          <section id="map" aria-labelledby="h-map" className="space-y-4">
            <h2 id="h-map" className="border-b border-line pb-2 text-xl font-semibold">
              Slide map
            </h2>
            <p className="max-w-3xl text-sm text-fg-mid">
              Choose the exhibit each finance slide shows. Slides left on Keep stay exactly as published. Only the deck&apos;s investor finance exhibits can be
              placed.{" "}
              {map && !mapFits
                ? `The saved map was made for deck ${map.map.deckVersion}, a different upload, so it is not used. Map this deck and save.`
                : map
                  ? `Saved for deck ${map.map.deckVersion}.`
                  : "No map is saved yet."}
            </p>
            <form action={saveDeckMapAction} className="space-y-4">
              <input type="hidden" name="program" value={campaign.slug} />
              <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {slides.map((s) => (
                  <li key={s.n} className="space-y-2 rounded-lg border border-line p-3 text-sm">
                    {s.thumb ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={s.thumb} alt={s.alt} className="aspect-video w-full rounded border border-line object-cover" loading="lazy" />
                    ) : (
                      <div className="flex aspect-video w-full items-center justify-center rounded border border-dashed border-line text-fg-mid">No preview</div>
                    )}
                    <p>
                      <span className="font-medium">Slide {s.n}</span>
                      {s.appendix ? <span className="text-fg-mid"> (appendix)</span> : null}
                    </p>
                    <p className="line-clamp-3 text-fg-mid">{s.alt}</p>
                    <label className="block font-medium">
                      Shows
                      <select name={`slide-${s.n}`} defaultValue={mapped[String(s.n)] ?? KEEP} className={field}>
                        <option value={KEEP}>Keep as published</option>
                        {choices.map((c) => (
                          <option key={c.exhibitId} value={c.exhibitId}>
                            {c.title} ({c.exhibitId} v{c.version})
                          </option>
                        ))}
                      </select>
                    </label>
                  </li>
                ))}
              </ol>
              <button type="submit" className={button}>
                Save slide map
              </button>
            </form>
          </section>
        </>
      )}

      <section aria-labelledby="h-staged" className="space-y-4">
        <h2 id="h-staged" className="border-b border-line pb-2 text-xl font-semibold">
          Staged versions
        </h2>
        {stagedSlides.length === 0 ? (
          <EmptyState title="Nothing staged">Choose Update Pitch Deck in the Scenario Lab preview to stage a version.</EmptyState>
        ) : (
          stagedSlides.map(({ record: r, slides: rs }) => {
            const isCurrent = deck?.manifest.version === r.version;
            const replaced = new Set(r.exhibits.map((e) => e.slide));
            return (
              <div key={r.version} id={`version-${r.version}`} className="space-y-3 rounded-lg border border-line p-4 text-sm">
                <h3 className="text-base font-semibold">
                  <span className="font-mono">{r.version}</span> {isCurrent ? <Badge tone="blue">Published</Badge> : <Badge>Staged</Badge>}
                </h3>
                <dl className="space-y-1">
                  <Row label="Scenario">{r.scenarioLabel}</Row>
                  <Row label="Snapshot">
                    <span className="font-mono">{r.snapshotId}</span> <span className="text-fg-mid">output {short(r.outputHash)}</span>
                  </Row>
                  <Row label="Staged from">
                    <span className="font-mono">{r.baseVersion}</span>
                  </Row>
                  <Row label="Staged">
                    {r.stagedBy}, {formatWhen(r.stagedAt)}
                  </Row>
                  <Row label="Replaced slides">
                    {r.exhibits.map((e) => (
                      <span key={e.slide} className="mr-3 inline-block">
                        Slide {e.slide}: <span className="font-mono">{e.exhibitId}</span> v{e.exhibitVersion}
                      </span>
                    ))}
                  </Row>
                </dl>
                <details>
                  <summary className="cursor-pointer font-medium">Slides ({rs.length})</summary>
                  <ol className="mt-3 grid gap-3 sm:grid-cols-3 lg:grid-cols-4">
                    {rs.map((s) => (
                      <li key={s.n} className={`space-y-1 rounded border p-2 ${replaced.has(s.n) ? "border-spaarke-blue" : "border-line"}`}>
                        {s.thumb ? (
                          <a href={s.full ?? s.thumb} target="_blank" rel="noreferrer">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={s.thumb} alt={s.alt} className="aspect-video w-full rounded object-cover" loading="lazy" />
                          </a>
                        ) : null}
                        <p>
                          Slide {s.n}
                          {replaced.has(s.n) ? <span className="font-medium"> (updated)</span> : null}
                        </p>
                      </li>
                    ))}
                  </ol>
                </details>
                {!isCurrent ? (
                  <form action={publishDeckAction} className="max-w-xl space-y-3">
                    <input type="hidden" name="program" value={campaign.slug} />
                    <input type="hidden" name="version" value={r.version} />
                    <fieldset disabled={!approver} className="space-y-3">
                      <Confirm>I confirm: publish version {r.version}. Every investor in this program sees it in Our Pitch within a few minutes.</Confirm>
                      <button type="submit" className={button}>
                        Publish {r.version}
                      </button>
                    </fieldset>
                    {!approver ? <Reason /> : null}
                  </form>
                ) : null}
              </div>
            );
          })
        )}
      </section>
    </article>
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
  return <p className="text-fg-mid">Turned off: only the approvers named in PLAN_APPROVERS publish and roll back the deck.</p>;
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[10rem_1fr] gap-2">
      <dt className="text-fg-mid">{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

function History({ pointer }: { pointer: DeckPointer }) {
  if (!pointer.history?.length) return null;
  return (
    <table className="w-full text-left text-sm">
      <caption className="sr-only">Every publish and rollback of the deck, newest first</caption>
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
            <td className="py-1 pr-4 font-mono">{h.version}</td>
            <td className="py-1 pr-4">{h.by}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
