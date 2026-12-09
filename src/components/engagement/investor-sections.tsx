import type { InvestorView } from "@/lib/market/investor-page";
import { createTransferCode } from "@/lib/engagement/transfer";
import { loadGraphFlow } from "@/lib/meet/graph-flow";
import { investorWindowDays } from "@/lib/meet/config";
import { getBookingsPageUrl } from "@/lib/bookings";
import { MeetBookingFlow } from "@/components/meet/MeetBookingFlow";
import { OpenOnHash } from "@/components/investor/SectionTags";
import { VideoPlayer } from "@/components/investor/VideoPlayer";
import { DeckActions } from "@/components/investor/DeckActions";
import { DeckViewer } from "@/components/investor/DeckViewer";
import { FitQuestions } from "@/components/investor/FitQuestions";
import { MoreInfoCard } from "@/components/investor/MoreInfoCard";
import { fitTexts } from "@/lib/market/investor-answers";
import { Markdown } from "@/components/investor/Markdown";
import { ShareForm } from "@/components/investor/ShareForm";
import { EmailMyLink } from "@/components/investor/EmailMyLink";
import QRCode from "qrcode";
import { connectorBase, OwnAi } from "@/components/engagement/InvestorAssistant";
import type { Shown } from "@/components/engagement/investor-workspace";
import { AskSpaarkeButton } from "@/components/investor/AskSpaarkeButton";
import { ReadTracker } from "@/components/investor/ReadTracker";
import { fitOutcome } from "@/lib/engagement/fit-outcome";
import { hasOpportunity, parseHighlights, parseOpportunity, parseThesisBrief, type BriefIcon, type Opportunity } from "@/lib/engagement/pitch";

/**
 * The investor workspace's sections (Engagement Method FR-20 to FR-22). Each
 * view under /investor puts together the ones it shows; the material in them
 * is the approved material the workspace loaded after `authorize`.
 */

export const H2 = "font-display text-[28px] font-medium tracking-tight sm:text-[36px]";
export const H1 = "font-display text-[32px] leading-tight font-medium tracking-[-0.02em] sm:text-[40px]";
export const SECTION = "scroll-mt-6 pt-12";
export const NOT_YET = "text-fg-mid mt-6 rounded-2xl border border-dashed border-black/20 bg-white/60 p-6 text-[15px]";
export const LEAD = "text-fg-mid mt-3 max-w-2xl text-[17px] leading-relaxed";

/**
 * The reCAPTCHA site key for this page's forms, only when the server checks
 * the answer. The build bakes the site key in, so without this a preview with
 * the secret removed would still run a widget that fails on its address.
 */
export function captchaSiteKey(): string {
  return process.env.RECAPTCHA_SECRET_KEY ? (process.env.RECAPTCHA_SITE_KEY ?? "") : "";
}

/** A view's heading and the line under it. */
export function ViewHeader({ title, lead, id }: { title: string; lead?: string; id: string }) {
  return (
    <header className="pt-8">
      <h1 id={id} className={H1}>
        {title}
      </h1>
      {lead && <p className={LEAD}>{lead}</p>}
    </header>
  );
}

/**
 * At a glance and the full terms: approved raise information only. In the
 * informational view (FR-26) the box is for reference: it does not present
 * the round as an ask, and the terms stay folded.
 */
export function RoundSection({ view, informational = false }: { view: InvestorView; informational?: boolean }) {
  const m = view.material;
  const summary = m.summary.text.trim();
  const memo = m.memo.text.trim();
  const disclaimer = m.disclaimer.text.trim();
  return (
    <section id="round" aria-labelledby="round-h" className="scroll-mt-6 pt-8">
      <div className="border-line rounded-2xl border bg-white p-6 sm:p-8">
        <p className="text-[13px] font-semibold tracking-[0.08em] text-[#2f4bc0] uppercase">{informational ? "For reference" : "The raise"}</p>
        <h2 id="round-h" className="font-display mt-2 text-[26px] font-medium tracking-tight sm:text-[30px]">
          At a glance
        </h2>
        {summary && <Markdown text={summary} className="mt-4" />}
        {memo && (
          <details id="terms" open={!summary && !informational} className="border-line group mt-6 border-t pt-5">
            <summary className="text-cta-blue cursor-pointer list-none text-[15px] font-medium [&::-webkit-details-marker]:hidden">
              <span className="group-open:hidden">Read the full terms</span>
              <span className="hidden group-open:inline">Hide the full terms</span>
            </summary>
            <div className="mt-5">
              <Markdown text={memo} />
              {disclaimer && <p className="text-fg-low mt-6 text-[13px] leading-relaxed whitespace-pre-line">{disclaimer}</p>}
            </div>
          </details>
        )}
        {memo && <OpenOnHash detailsId="terms" hashes={["terms", "round"]} />}
      </div>
    </section>
  );
}

const CARD = "border-line rounded-2xl border bg-white p-6 sm:p-8";
const EYEBROW = "text-[13px] font-semibold tracking-[0.08em] text-[#2f4bc0] uppercase";
const OUTLINE_BTN =
  "border-line-strong inline-flex min-h-11 items-center gap-2 rounded-full border bg-white px-5 text-[15px] font-medium hover:border-black focus-visible:ring-cta-blue focus-visible:ring-2 focus-visible:outline-none";

/** Icons for the Thesis TL;DR, in the site's line style. */
const BRIEF_ICON_PATHS: Record<BriefIcon, string> = {
  market: "M3 17l6-6 4 4 8-8m0 0h-5m5 0v5",
  firms: "M4 21V5a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1v16m0-10h5a1 1 0 0 1 1 1v9M3 21h18M8 8h2m-2 4h2m-2 4h2",
  model: "M12 7a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm-6 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm12 0a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM12 7v4m0 0-6 6m6-6 6 6",
  technology: "M4 7h16M4 12h16M4 17h16M6 4h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z",
  economics: "M4 20h16M7 17v-4m4 4V9m4 8v-6m4 6V6M4 11l5-5 4 3 7-6",
  scale: "M5 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm0 0v6a2 2 0 0 0 2 2h4m0 0a2 2 0 1 0 4 0 2 2 0 0 0-4 0Zm4-12h4a2 2 0 0 1 2 2v2",
  plan: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-4a5 5 0 1 0 0-10 5 5 0 0 0 0 10Zm0-4a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z",
};

/** Thesis TL;DR (Ralph, 2026-12-09): the approved points, each with an icon, and two ways on. */
export function ThesisBriefSection({ view, shown }: { view: InvestorView; shown: Shown }) {
  const points = parseThesisBrief(view.material.thesis_brief.text);
  if (!points.length) return null;
  return (
    <section id="tldr" aria-labelledby="tldr-h" className="scroll-mt-6 pt-8">
      <div className={CARD}>
        <p className={EYEBROW}>The investment opportunity</p>
        <h2 id="tldr-h" className="font-display mt-2 text-[28px] font-medium tracking-tight sm:text-[34px]">
          Thesis TL;DR
        </h2>
        <p className="text-fg-mid mt-1 text-[16px]">A 60-second overview</p>
        {/* Reading the TL;DR counts as reading the overview (investor raise FR-08). */}
        <ReadTracker>
        <ol className="border-line mt-6 grid gap-5 border-t pt-6">
          {points.map((p, i) => (
            <li key={i} className="grid grid-cols-[2.5rem_1fr] gap-x-3">
              <span aria-hidden="true" className="mt-0.5 grid h-9 w-9 place-items-center rounded-xl bg-[#eef2fd] text-[#2f4bc0]">
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                  <path d={BRIEF_ICON_PATHS[p.icon]} />
                </svg>
              </span>
              <div className="min-w-0">
                <p className="text-[17px] leading-snug font-semibold">{p.headline}</p>
                {p.text && <p className="text-fg-mid mt-1 text-[15px] leading-relaxed">{p.text}</p>}
              </div>
            </li>
          ))}
        </ol>
        </ReadTracker>
        {(shown.lab || shown.chat) && (
          <div className="border-line mt-6 flex flex-wrap gap-3 border-t pt-6">
            {shown.lab && (
              <a href="/investor/lab" className={OUTLINE_BTN}>
                Explore the economics <span aria-hidden="true">→</span>
              </a>
            )}
            {shown.chat && <AskSpaarkeButton label="Ask Spaarke about our thesis" className={OUTLINE_BTN} />}
          </div>
        )}
      </div>
    </section>
  );
}

/** A Word from Ralph: his photo, the bio, career highlights, and the welcome video when there is one. */
export function FounderSection({ view, shown }: { view: InvestorView; shown: Shown }) {
  const bio = view.material.bio.text.trim();
  const highlights = parseHighlights(view.material.founder_highlights.text);
  return (
    <section id="founder" aria-labelledby="founder-h" className={SECTION}>
      <h2 id="founder-h" className={H2}>
        A Word from Ralph
      </h2>
      {(view.photoUrl || bio || highlights.length > 0) && (
        <div className={`${CARD} mt-6 grid gap-6 md:grid-cols-[180px_minmax(0,1fr)] md:gap-8`}>
          {view.photoUrl && (
            // A two-hour signed link to the private photo; next/image cannot optimize it.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={view.photoUrl} alt="Ralph Schroeder" className="aspect-square w-32 rounded-2xl object-cover md:w-full" />
          )}
          <div className={`min-w-0 ${view.photoUrl ? "" : "md:col-span-2"}`}>
            {bio && <Markdown text={bio} />}
            {highlights.length > 0 && (
              <>
                <h3 className={`text-[15px] font-semibold ${bio ? "mt-6" : ""}`}>Career highlights</h3>
                <ul className="mt-3 grid gap-2">
                  {highlights.map((h, i) => (
                    <li key={i} className="flex gap-3 text-[15px] leading-relaxed">
                      <span aria-hidden="true" className="mt-[9px] h-1.5 w-1.5 shrink-0 rounded-full bg-[#4060DC]" />
                      <span>{h}</span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        </div>
      )}
      {shown.video && (
        <div id="video" className="mt-6 scroll-mt-6">
          <VideoPlayer firstName={view.firstName} />
        </div>
      )}
    </section>
  );
}

/** Our Pitch Deck: the slides, or the PDF while there are no slides. */
export function PitchDeckSection({ view }: { view: InvestorView }) {
  return (
    <section id="deck" aria-labelledby="deck-h" className={SECTION}>
      <h2 id="deck-h" className={H2}>
        Our Pitch Deck
      </h2>
      {view.slides ? (
        <div className="mt-6">
          <DeckViewer initial={view.slides} hasPdf={view.hasDeck} />
        </div>
      ) : view.hasDeck ? (
        <div className={`${CARD} mt-6`}>
          <p className="text-fg-mid text-[15px] leading-relaxed">The full investor presentation, as a PDF.</p>
          <DeckActions />
        </div>
      ) : (
        <p className={NOT_YET}>The deck will be here shortly.</p>
      )}
    </section>
  );
}

// The use-of-funds chart's hues: the validated categorical order (dataviz reference palette, light), never cycled.
const SLICE_COLORS = ["#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac", "#008a17"];

/** A donut of the use of funds, with a 2px surface gap between slices; the legend beside it carries the labels. */
function UseOfFunds({ uses }: { uses: Opportunity["uses"] }) {
  const total = uses.reduce((n, u) => n + u.pct, 0);
  const R = 42;
  const C = 2 * Math.PI * R;
  const lens = uses.map((u) => (u.pct / total) * C);
  const starts = lens.map((_, i) => lens.slice(0, i).reduce((n, l) => n + l, 0));
  return (
    <div className="mt-4 flex flex-wrap items-center gap-5">
      <svg viewBox="0 0 100 100" className="h-32 w-32 shrink-0 -rotate-90" role="img" aria-label="Use of funds, as shares of the raise; the list beside it gives each share">
        {uses.map((u, i) => {
          return (
            <circle
              key={u.label}
              cx="50"
              cy="50"
              r={R}
              fill="none"
              stroke={SLICE_COLORS[i]}
              strokeWidth="14"
              strokeDasharray={`${Math.max(0, lens[i] - 1.2)} ${C}`}
              strokeDashoffset={-starts[i]}
            >
              <title>{`${u.label}: ${u.pct}%`}</title>
            </circle>
          );
        })}
      </svg>
      <ul className="grid min-w-0 flex-1 gap-1.5 text-[14px]">
        {uses.map((u, i) => (
          <li key={u.label} className="flex items-baseline gap-2">
            <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 translate-y-[1px] rounded-sm" style={{ background: SLICE_COLORS[i] }} />
            <span className="min-w-0 flex-1">{u.label}</span>
            <span className="text-fg font-medium tabular-nums">{u.pct}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

const BOX = "border-line flex min-w-0 flex-col rounded-2xl border bg-white p-6";
const BOX_H = "text-fg-mid text-[13px] font-semibold tracking-[0.08em] uppercase";

/**
 * The Investment Opportunity (Ralph, 2026-12-09): the raise, its key terms,
 * the use of funds and the two-year goals, each a box from the approved
 * `opportunity` material. A box with no lines is not shown; nothing here is
 * a default or an estimate. The page note under the view carries the disclaimer.
 */
export function OpportunitySection({ view }: { view: InvestorView }) {
  const o = parseOpportunity(view.material.opportunity.text);
  if (!hasOpportunity(o)) return null;
  return (
    <section id="opportunity" aria-labelledby="opportunity-h" className={SECTION}>
      <h2 id="opportunity-h" className={H2}>
        The Investment Opportunity
      </h2>
      <div className="mt-6 grid gap-4 md:grid-cols-2">
        {(o.raise || o.round) && (
          <div className={BOX}>
            <h3 className={BOX_H}>The raise</h3>
            {o.raise && <p className="font-display mt-3 text-[40px] leading-none font-medium tracking-tight tabular-nums">{o.raise}</p>}
            {o.round && <p className="text-fg-mid mt-2 text-[17px]">{o.round}</p>}
          </div>
        )}
        {o.terms.length > 0 && (
          <div className={BOX}>
            <h3 className={BOX_H}>Key terms</h3>
            <ul className="mt-3 grid gap-2">
              {o.terms.map((t, i) => (
                <li key={i} className="flex gap-3 text-[16px] leading-snug">
                  <svg aria-hidden="true" viewBox="0 0 24 24" className="mt-0.5 h-5 w-5 shrink-0 text-[#2f4bc0]" fill="none" stroke="currentColor" strokeWidth="1.8">
                    <circle cx="12" cy="12" r="9" />
                    <path d="M8 12.5l2.7 2.7L16 9.8" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  <span>{t}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
        {o.uses.length > 0 && (
          <div className={BOX}>
            <h3 className={BOX_H}>Use of funds</h3>
            <UseOfFunds uses={o.uses} />
          </div>
        )}
        {o.goals.length > 0 && (
          <div className={BOX}>
            <h3 className={BOX_H}>Two-year goals</h3>
            <ol className="mt-4 grid gap-0">
              {o.goals.map((g, i) => (
                <li key={i} className="grid grid-cols-[1rem_1fr] gap-x-3">
                  <span aria-hidden="true" className="flex flex-col items-center">
                    <span className="mt-1.5 h-3 w-3 shrink-0 rounded-full border-2 border-[#4060DC] bg-white" />
                    {i < o.goals.length - 1 && <span className="w-px flex-1 bg-[#4060DC]/30" />}
                  </span>
                  <div className="min-w-0 pb-4">
                    {g.when && <p className="text-[13px] font-semibold text-[#2f4bc0]">{g.when}</p>}
                    <p className="text-[15px] leading-snug">{g.what}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        )}
      </div>
    </section>
  );
}

/**
 * The fit questionnaire, this participant's own answers, with its texts from
 * the approved `fit_questions` material over the standard ones (FR-23).
 */
export function FitSection({ view, informational = false }: { view: InvestorView; informational?: boolean }) {
  // The outcome in words only: the score stays on the server, for Spaarke's tracking (Ralph, 2026-12-09).
  const outcome = view.fitResult ? fitOutcome(view.answers, view.fitResult.band) : null;
  return <FitQuestions initial={view.answers} initialOutcome={outcome} texts={fitTexts(view.material.fit_questions.text)} informational={informational} />;
}

/** Asking Ralph for what would help decide (investor raise FR-12). */
export function MoreInfoSection({ view }: { view: InvestorView }) {
  return <MoreInfoCard sentBefore={view.moreInfoSent} />;
}

/** Booking a call with Ralph. */
export async function BookSection({ view }: { view: InvestorView }) {
  const graph = await loadGraphFlow("investor.page", { windowDays: investorWindowDays() });
  const bookingsUrl = graph ? null : getBookingsPageUrl();
  if (graph) {
    return (
      <MeetBookingFlow
        initialSlots={graph.slots}
        durationMinutes={graph.durationMinutes}
        recaptchaSiteKey={captchaSiteKey()}
        compact
        split
        availabilityUrl="/api/meet/availability?for=investor"
        idPrefix="inv-book"
        prefill={{ name: view.name, email: view.email, organization: view.organization }}
        lockIdentity
      />
    );
  }
  if (bookingsUrl) {
    return (
      <p className="mt-6">
        <a
          href={bookingsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-12 items-center rounded-full bg-[#4060DC] px-6 text-sm font-medium text-white"
        >
          Choose a time
        </a>
      </p>
    );
  }
  return <p className={NOT_YET}>Online booking is not available right now. Reply to your invitation and Ralph will propose times.</p>;
}

/** Sharing with a colleague. */
export function ShareSection({ view }: { view: InvestorView }) {
  return <ShareForm recaptchaSiteKey={captchaSiteKey()} sharer={view.firstName} />;
}

/** The visitor's own assistant, as a section, when Spaarke's chat fills the pane. */
export function OwnAiSection({ view }: { view: InvestorView }) {
  return <OwnAi view={view} inPane={false} />;
}

/**
 * "Open this page on another device" (investor raise FR-29). On a computer, a
 * QR code of a one-use transfer link: the phone's camera opens the workspace
 * there, signed in. Everywhere, "Email me my link". The QR code is drawn on
 * the server.
 */
export async function OtherDevice({ view }: { view: InvestorView }) {
  // A one-use, ten-minute transfer code, never the personal key (Engagement Method FR-06).
  const code = await createTransferCode({ slug: view.slug, contactId: view.contactId, key: view.key }).catch(() => null);
  const link = code ? `${await connectorBase()}/i/t/${code}` : null;
  if (!link) return null;
  const svg = await QRCode.toString(link, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#000000", light: "#ffffff" } });
  return (
    <div className="border-line mt-10 flex items-center gap-6 rounded-2xl border bg-white p-5 sm:p-6">
      <div
        className="hidden h-32 w-32 shrink-0 sm:block [&>svg]:h-full [&>svg]:w-full"
        role="img"
        aria-label="QR code that opens your workspace on your phone"
        dangerouslySetInnerHTML={{ __html: svg }}
      />
      <div className="min-w-0">
        <h2 className="text-[17px] font-semibold">
          <span className="hidden sm:inline">Open this page on your phone</span>
          <span className="sm:hidden">Open this page on your computer</span>
        </h2>
        <p className="text-fg-mid mt-1.5 mb-4 text-[15px] leading-relaxed">
          <span className="hidden sm:inline">
            Point your phone&rsquo;s camera at the code to open your page there, already signed in. Or email yourself the link.
          </span>
          <span className="sm:hidden">Email yourself the link, then open it on your computer. It signs you in there too.</span>
        </p>
        <EmailMyLink />
      </div>
    </div>
  );
}
