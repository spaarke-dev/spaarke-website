import type { InvestorView } from "@/lib/market/investor-page";
import { createTransferCode } from "@/lib/engagement/transfer";
import { loadGraphFlow } from "@/lib/meet/graph-flow";
import { investorWindowDays } from "@/lib/meet/config";
import { getBookingsPageUrl } from "@/lib/bookings";
import { MeetBookingFlow } from "@/components/meet/MeetBookingFlow";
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
import { INVESTOR_ROUTES, type Shown } from "@/components/engagement/investor-workspace";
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

/**
 * Thesis TL;DR (Ralph, 2026-12-09): the approved points, each with an icon,
 * and two ways on. The view's own heading names it ("Thesis TL;DR", "A
 * 60-second overview"), so the card has none.
 */
export function ThesisBriefSection({ view, shown }: { view: InvestorView; shown: Shown }) {
  const points = parseThesisBrief(view.material.thesis_brief.text);
  if (!points.length) return null;
  return (
    <section id="tldr" aria-labelledby="thesis-h" className="scroll-mt-6 pt-8">
      <div className={CARD}>
        <p className={EYEBROW}>The investment opportunity</p>
        {/* Reading the TL;DR counts as reading the overview (investor raise FR-08). */}
        <ReadTracker>
          <ol className="mt-6 grid gap-8">
            {points.map((p, i) => (
              <li key={i} className="grid grid-cols-[2.75rem_1fr] gap-x-5">
                <span aria-hidden="true" className="grid h-11 w-11 place-items-center rounded-xl bg-[#eef2fd] text-[#2f4bc0]">
                  <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                    <path d={BRIEF_ICON_PATHS[p.icon]} />
                  </svg>
                </span>
                <div className="min-w-0 pt-0.5">
                  <p className="text-[18px] leading-snug font-semibold">{p.headline}</p>
                  {p.text && <p className="text-fg-mid mt-2 text-[16px] leading-relaxed">{p.text}</p>}
                </div>
              </li>
            ))}
          </ol>
        </ReadTracker>
        {(shown.lab || shown.chat) && (
          <div className="border-line mt-8 flex flex-wrap gap-3 border-t pt-6">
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
        // Two columns, the photo on the left (Ralph, 2026-12-09); one column on a phone.
        <div className={`${CARD} mt-6 grid gap-6 md:grid-cols-[minmax(0,240px)_minmax(0,1fr)] md:gap-10`}>
          {view.photoUrl && (
            // A two-hour signed link to the private photo; next/image cannot optimize it.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={view.photoUrl} alt="Ralph Schroeder" className="aspect-square w-40 rounded-2xl object-cover md:w-full" />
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

/** The Pitch Deck: the slides, or the PDF while there are no slides. */
export function PitchDeckSection({ view }: { view: InvestorView }) {
  return (
    <section id="deck" aria-labelledby="deck-h" className={SECTION}>
      {view.slides ? (
        // The viewer puts its Add Appendix button beside the heading (Ralph, 2026-12-09).
        <DeckViewer
          initial={view.slides}
          hasPdf={view.hasDeck}
          heading={{ id: "deck-h", text: "The Pitch Deck", className: H2 }}
        />
      ) : view.hasDeck ? (
        <>
          <h2 id="deck-h" className={H2}>
            The Pitch Deck
          </h2>
          <div className={`${CARD} mt-6`}>
            <p className="text-fg-mid text-[15px] leading-relaxed">The full investor presentation, as a PDF.</p>
            <DeckActions />
          </div>
        </>
      ) : (
        <>
          <h2 id="deck-h" className={H2}>
            The Pitch Deck
          </h2>
          <p className={NOT_YET}>The deck will be here shortly.</p>
        </>
      )}
    </section>
  );
}

// The use-of-funds chart's hues: the validated categorical order (dataviz reference palette, light), never cycled.
// Restrained, after Ralph’s mockup; validated (lightness, chroma, CVD and normal-vision separation pass; the legend carries the labels).
const SLICE_COLORS = ["#3f63d8", "#109c82", "#d69400", "#9b74e0", "#e06c8c", "#5f8f1a"];

/**
 * A donut of the use of funds, with a 2px surface gap between slices and the
 * raise in the middle; the list under it carries the labels and shares.
 */
function UseOfFunds({ uses, center }: { uses: Opportunity["uses"]; center?: string }) {
  const total = uses.reduce((n, u) => n + u.pct, 0);
  const R = 40;
  const C = 2 * Math.PI * R;
  const lens = uses.map((u) => (u.pct / total) * C);
  const starts = lens.map((_, i) => lens.slice(0, i).reduce((n, l) => n + l, 0));
  return (
    <>
      <div className="relative mx-auto mt-5 h-[150px] w-[150px] shrink-0">
        <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90" role="img" aria-label={`Use of funds: ${uses.map((u) => `${u.label} ${u.pct}%`).join(", ")}`}>
          {uses.map((u, i) => (
            <circle
              key={u.label}
              cx="50"
              cy="50"
              r={R}
              fill="none"
              stroke={SLICE_COLORS[i]}
              strokeWidth="16"
              strokeDasharray={`${Math.max(0, lens[i] - 1.2)} ${C}`}
              strokeDashoffset={-starts[i]}
            >
              <title>{`${u.label}: ${u.pct}%`}</title>
            </circle>
          ))}
        </svg>
        {center && (
          <div aria-hidden="true" className="absolute inset-0 grid place-content-center text-center">
            <p className="text-[20px] leading-none font-semibold tabular-nums">{center}</p>
            <p className="text-fg-mid mt-1 text-[11px]">Initial capital</p>
          </div>
        )}
      </div>
      <ul className="mt-5 grid gap-2.5 text-[15px]">
        {uses.map((u, i) => (
          <li key={u.label} className="flex items-baseline gap-3">
            <span aria-hidden="true" className="h-3 w-3 shrink-0 translate-y-[1px] rounded-[3px]" style={{ background: SLICE_COLORS[i] }} />
            <span className="min-w-0 flex-1">{u.label}</span>
            <span className="font-semibold tabular-nums">{u.pct}%</span>
          </li>
        ))}
      </ul>
    </>
  );
}

/**
 * Revenue rising faster than costs as the network grows. A concept, not a
 * forecast: no figures, no axis values, and the note under the cards says so.
 */
function ValueCurve() {
  return (
    <figure className="mt-4">
      <svg
        viewBox="0 0 320 150"
        className="h-[150px] w-full"
        role="img"
        aria-label="Conceptual graphic, not a forecast: as the network grows, revenue rises faster than costs, and the gap between them is the operating leverage."
      >
        <path d="M24 8V126H312" fill="none" stroke="currentColor" strokeOpacity="0.2" strokeWidth="1" />
        <path d="M30 118C110 112 170 88 300 22" fill="none" stroke="#3f63d8" strokeWidth="2" strokeLinecap="round" />
        <path d="M30 121C140 102 220 86 300 70" fill="none" stroke="#a8781a" strokeWidth="2" strokeLinecap="round" />
        <text x="300" y="14" textAnchor="end" className="fill-[#2f4bc0] text-[11px]">Revenue</text>
        <text x="300" y="86" textAnchor="end" className="fill-[#7a5610] text-[11px]">Costs</text>
        {/* The gap at the right end is the operating leverage: a bracket, and the label inside the gap. */}
        <path d="M306 24V68" fill="none" stroke="currentColor" strokeOpacity="0.35" strokeWidth="1" strokeDasharray="2 2" />
        <text x="296" textAnchor="end" className="fill-current text-[10px] opacity-70">
          <tspan x="296" y="55">Operating</tspan>
          <tspan x="296" y="66">leverage</tspan>
        </text>
        <text x="168" y="144" textAnchor="middle" className="fill-current text-[10px] opacity-70">Network scale</text>
      </svg>
    </figure>
  );
}

const CARD_SM = "border-line min-w-0 rounded-2xl border bg-white p-5";
const CARD_LG = "border-line flex min-w-0 flex-col rounded-2xl border bg-white p-6";
const CARD_H = "text-fg-mid text-[12px] font-semibold tracking-[0.08em] uppercase";
const FIGURE = "font-display mt-2 text-[34px] leading-none font-medium tracking-tight tabular-nums sm:text-[38px]";
const MORE = "mt-auto border-line block border-t pt-4 text-[15px] font-semibold text-[#2f4bc0] underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2f4bc0]";

/**
 * The Investment Opportunity, 2 x 3 (Ralph's mockup, 2026-12-09): the round
 * (the one dark card) and three figure cards, then the use of funds and
 * Building enterprise value, from the approved `opportunity` material. Two
 * columns whenever the content pane is 600px or wider (a container query, so
 * the Ask Spaarke pane counts), one below. A card with no lines is not shown;
 * nothing here is a default or an estimate. The links open the lab's existing
 * views on the published case.
 */
export function OpportunitySection({ view, shown }: { view: InvestorView; shown: Shown }) {
  const o = parseOpportunity(view.material.opportunity.text);
  if (!hasOpportunity(o)) return null;
  const funding = `${INVESTOR_ROUTES.lab}?view=funding`;
  const network = `${INVESTOR_ROUTES.lab}?view=network`;
  return (
    <section id="opportunity" aria-labelledby="opportunity-h" className={SECTION}>
      <div className="@container rounded-3xl bg-black/[0.035] p-4 sm:p-6">
        <h2 id="opportunity-h" className={H2}>
          The Investment Opportunity
        </h2>
        {o.lead && <p className="text-fg-mid mt-1.5 text-[16px]">{o.lead}</p>}
        <div className="mt-5 grid gap-3.5 @min-[600px]:grid-cols-2">
          {(o.raise || o.round) && (
            <div className="min-w-0 rounded-2xl bg-[#111] p-5 text-white">
              <h3 className="text-[12px] font-semibold tracking-[0.08em] text-white/70 uppercase">The round</h3>
              {o.raise && <p className={FIGURE}>{o.raise}</p>}
              {o.round && <p className="mt-2 text-[14px] text-white/75">{o.round}</p>}
            </div>
          )}
          {o.metrics.map((m) => (
            <div key={m.label} className={CARD_SM}>
              <h3 className={CARD_H}>{m.label}</h3>
              <p className={FIGURE}>{m.value}</p>
              {m.caption && <p className="text-fg-mid mt-2 text-[14px]">{m.caption}</p>}
            </div>
          ))}
          {o.uses.length > 0 && (
            <div className={CARD_LG}>
              <h3 className={CARD_H}>Capital deployment</h3>
              <UseOfFunds uses={o.uses} center={o.raise} />
              <div className="mt-6 flex flex-1 flex-col">
                {shown.lab && (
                  <a href={funding} className={MORE}>
                    Explore the funding model <span aria-hidden="true">→</span>
                  </a>
                )}
              </div>
            </div>
          )}
          {(o.values.length > 0 || o.goals.length > 0) && (
            <div className={CARD_LG}>
              <h3 className={CARD_H}>{o.values.length ? "Building enterprise value" : "Two-year goals"}</h3>
              {o.values.length > 0 && <ValueCurve />}
              <ul className="mt-4 grid gap-3">
                {(o.values.length ? o.values : o.goals.map((g) => ({ headline: g.when || g.what, text: g.when ? g.what : "" }))).map((v, i) => (
                  <li key={i} className="grid grid-cols-[1rem_1fr] gap-x-2">
                    <span aria-hidden="true" className="text-[16px] leading-snug font-semibold text-[#2f4bc0]">+</span>
                    <div className="min-w-0">
                      <p className="text-[15px] leading-snug font-semibold">{v.headline}</p>
                      {v.text && <p className="text-fg-mid mt-0.5 text-[14px] leading-snug">{v.text}</p>}
                    </div>
                  </li>
                ))}
              </ul>
              <div className="mt-6 flex flex-1 flex-col">
                {shown.lab && (
                  <a href={network} className={MORE}>
                    Explore network economics <span aria-hidden="true">→</span>
                  </a>
                )}
              </div>
            </div>
          )}
        </div>
        {(o.note || o.values.length > 0) && (
          <p className="text-fg-mid mt-4 text-[13px] leading-relaxed">
            {o.note ?? "The value creation graphic is conceptual, not a forecast."}
          </p>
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
