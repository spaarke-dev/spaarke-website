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
import { hasOpportunity, hasStrategy, parseHighlights, parseOpportunity, parseThesisBriefDoc, type BriefIcon, type Opportunity, type PitchLink } from "@/lib/engagement/pitch";
import { INVESTOR_VIEW_IDS } from "@/components/scenario/investor/views";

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

/** Icons for The Investment Opportunity's cards, in the site's line style (after Ralph's example, 2026-12-10). */
const BRIEF_ICON_PATHS: Record<BriefIcon, string> = {
  market: "M3 21h18M5 21v-4m4 4v-7m4 7v-5m4 5V9M4 12l5-5 4 3 7-6m0 0h-4m4 0v4",
  firms: "M4 21V5a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1v16m0-10h5a1 1 0 0 1 1 1v9M3 21h18M8 8h2m-2 4h2m-2 4h2",
  technology: "M7 5h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Zm3 5h4v4h-4v-4ZM9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3",
  model: "M3 8l9-4 9 4-9 4-9-4Zm0 4 9 4 9-4M3 16l9 4 9-4",
  scale: "M12 8a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm-6 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm12 0a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM12 8v4m0 0H6v4m6-4h6v4",
  economics: "M3 17l6-6 4 4 8-8m0 0h-5m5 0v5",
  plan: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-4a5 5 0 1 0 0-10 5 5 0 0 0 0 10Zm0-4a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z",
};

/** Where a card goes when its material names no link: existing destinations only. */
const DEFAULT_LINKS: Record<BriefIcon, PitchLink> = {
  market: { kind: "deck" },
  firms: { kind: "deck" },
  technology: { kind: "deck" },
  model: { kind: "lab", view: "maturity" },
  scale: { kind: "lab", view: "scale" },
  economics: { kind: "lab", view: "member" },
  plan: { kind: "lab", view: "funding" },
};

/**
 * A link's address in the workspace, or null when its destination is not
 * there for this participant. A lab view that is not published, or not one
 * of the lab's views, falls back to the deck; nothing outside the workspace.
 */
export function pitchHref(link: PitchLink, shown: Shown): string | null {
  const deck = shown.deck ? `${INVESTOR_ROUTES.thesis}#deck` : null;
  if (link.kind === "deck") return deck;
  if (link.kind === "diligence") return INVESTOR_ROUTES.diligence;
  return shown.lab && (INVESTOR_VIEW_IDS as readonly string[]).includes(link.view) ? `${INVESTOR_ROUTES.lab}?view=${link.view}` : deck;
}

const PANEL = "@container rounded-3xl bg-black/[0.035] p-4 sm:p-6";
const FOOT_LINK =
  "inline-flex min-h-11 items-center gap-1.5 text-[17px] font-semibold text-[#2f4bc0] underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2f4bc0]";

/**
 * The Investment Opportunity (Ralph's directive, 2026-12-10): a heading, a
 * line under it, and the approved points as a 2 x 3 grid of cards, each
 * linking to where the point is made in full. Two columns when the content
 * pane is 600px or wider (a container query, so the Ask Spaarke pane counts),
 * one below; the reading order is the material's order either way. Text and
 * figures come from the approved Thesis TL;DR material.
 */
export function ThesisBriefSection({ view, shown }: { view: InvestorView; shown: Shown }) {
  const brief = parseThesisBriefDoc(view.material.thesis_brief.text);
  if (!brief.points.length) return null;
  const footerHref = pitchHref(brief.footer?.link ?? { kind: "deck" }, shown);
  return (
    <section id="tldr" aria-labelledby="tldr-h" className="scroll-mt-6 pt-8">
      <div className={PANEL}>
        {brief.heading ? (
          <>
            <p className={EYEBROW}>The investment opportunity</p>
            <h2 id="tldr-h" className="font-display mt-3 text-[24px] leading-tight font-medium tracking-tight sm:text-[30px]">
              {brief.heading}
            </h2>
          </>
        ) : (
          <h2 id="tldr-h" className={EYEBROW}>
            The investment opportunity
          </h2>
        )}
        {brief.intro && <p className="text-fg-mid mt-3 text-[16px] leading-relaxed">{brief.intro}</p>}
        {/* Reading the points counts as reading the overview (investor raise FR-08). */}
        <ReadTracker>
          <ul className="mt-5 grid gap-3.5 @min-[600px]:grid-cols-2">
            {brief.points.map((p, i) => {
              const href = pitchHref(p.link ?? DEFAULT_LINKS[p.icon], shown);
              return (
                <li
                  key={i}
                  className="relative min-w-0 rounded-2xl border border-transparent bg-white p-5 transition-colors focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[#2f4bc0] hover:border-black/15 sm:p-6"
                >
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    className="h-8 w-8 text-[#2f4bc0]"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d={BRIEF_ICON_PATHS[p.icon]} />
                  </svg>
                  <h3 className="mt-4 text-[19px] leading-snug font-semibold sm:text-[20px]">
                    {href ? (
                      // The whole card is the link's target area; the heading is its name.
                      <a href={href} className="after:absolute after:inset-0 after:rounded-2xl after:content-[''] focus-visible:outline-none">
                        {p.headline}
                      </a>
                    ) : (
                      p.headline
                    )}
                  </h3>
                  {p.text && <p className="text-fg-mid mt-2 text-[15px] leading-relaxed sm:text-[16px]">{p.text}</p>}
                </li>
              );
            })}
          </ul>
        </ReadTracker>
        {((brief.footer && footerHref) || shown.chat) && (
          <div className="border-line mt-6 flex flex-wrap items-center justify-between gap-3 border-t pt-4">
            {brief.footer && footerHref ? (
              <a href={footerHref} className={FOOT_LINK}>
                {brief.footer.label} <span aria-hidden="true">→</span>
              </a>
            ) : (
              <span />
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

// The capital deployment chart's hues: the validated categorical order (dataviz reference palette, light), never cycled.
// Restrained, after Ralph’s mockup; validated (lightness, chroma, CVD and normal-vision separation pass; the legend carries the labels).
const SLICE_COLORS = ["#3f63d8", "#109c82", "#d69400", "#9b74e0", "#e06c8c", "#5f8f1a"];

/**
 * A donut of capital deployment, with a 2px surface gap between slices and
 * the raise in the middle; the table under it carries the labels, shares and,
 * where the material gives them, amounts.
 */
function UseOfFunds({ uses, center }: { uses: Opportunity["uses"]; center?: string }) {
  const total = uses.reduce((n, u) => n + u.pct, 0);
  const R = 40;
  const C = 2 * Math.PI * R;
  const lens = uses.map((u) => (u.pct / total) * C);
  const starts = lens.map((_, i) => lens.slice(0, i).reduce((n, l) => n + l, 0));
  const amounts = uses.some((u) => u.amount);
  return (
    <>
      <div className="relative mx-auto mt-5 h-[180px] w-[180px] shrink-0">
        <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90" aria-hidden="true">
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
              <title>{`${u.label}: ${u.pct}%${u.amount ? `, ${u.amount}` : ""}`}</title>
            </circle>
          ))}
        </svg>
        {center && (
          <div aria-hidden="true" className="absolute inset-0 grid place-content-center text-center">
            <p className="text-[24px] leading-none font-semibold tabular-nums">{center}</p>
            <p className="text-fg-mid mx-auto mt-1.5 max-w-[84px] text-center text-[11px] leading-tight">Pursued Seed Funding</p>
          </div>
        )}
      </div>
      {/* The chart's data as a table: the screen reader's version and the legend in one. */}
      <table className="mt-5 w-full text-[15px]">
        <caption className="sr-only">Capital deployment{center ? ` of ${center}` : ""}</caption>
        <thead className="sr-only">
          <tr>
            <th scope="col">Category</th>
            {amounts && <th scope="col">Amount</th>}
            <th scope="col">Share</th>
          </tr>
        </thead>
        <tbody>
          {uses.map((u, i) => (
            <tr key={u.label}>
              <th scope="row" className="py-1.5 text-left font-normal">
                <span className="flex items-baseline gap-3">
                  <span aria-hidden="true" className="h-3 w-3 shrink-0 translate-y-[1px] rounded-full" style={{ background: SLICE_COLORS[i] }} />
                  <span className="min-w-0">{u.label}</span>
                </span>
              </th>
              {amounts && <td className="text-fg-mid py-1.5 pl-3 text-right tabular-nums">{u.amount ?? ""}</td>}
              <td className="w-12 py-1.5 pl-3 text-right font-semibold tabular-nums">{u.pct}%</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

const BOX = "rounded-lg px-1 py-2 text-center leading-tight @min-[340px]:px-2";

/**
 * Build once, monetize across the network: proprietary technology over three
 * Spaarke-owned Firm-MSOs, each with its own management and P&L, converging
 * to consolidated group economics. The dashed line is the ownership boundary;
 * member law firms sit outside it. Conceptual: three boxes, not the count.
 */
function EnterpriseDiagram() {
  const msos = [1, 2, 3];
  return (
    <figure className="@container mt-5" aria-labelledby="enterprise-cap">
      <div className="rounded-xl border border-dashed border-[#2f4bc0]/60 p-2 pt-0 @min-[340px]:p-3 @min-[340px]:pt-0">
        <p className="-mx-0.5 -translate-y-1/2">
          <span className="bg-white px-1.5 text-[11px] font-semibold tracking-[0.06em] text-[#2f4bc0] uppercase">Spaarke group</span>
        </p>
        <div className={`${BOX} bg-[#3557c4] py-2.5 text-white`}>
          <p className="text-[15px] font-semibold">Proprietary technology</p>
          <p className="mt-0.5 text-[12px] text-white/85">Legal Operations Intelligence · AI · Center of Excellence</p>
        </div>
        {/* Branch: one stem from the technology to the three Firm-MSOs. */}
        <svg aria-hidden="true" viewBox="0 0 300 20" preserveAspectRatio="none" className="block h-4 w-full text-black/35">
          <path d="M150 0V10M50 10H250M50 10V20M150 10V20M250 10V20" fill="none" stroke="currentColor" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
        </svg>
        <ul className="grid grid-cols-3 gap-1.5 @min-[340px]:gap-2">
          {msos.map((n) => (
            <li key={n} className={`${BOX} border border-[#9fb3ee] bg-[#eef2fd]`}>
              <p className="text-[12px] font-semibold whitespace-nowrap @min-[340px]:text-[13px]">Firm-MSO {n}</p>
              <p className="text-fg-mid mt-0.5 text-[11px]">Own P&amp;L</p>
            </li>
          ))}
        </ul>
        {/* Converge: the three P&Ls roll up into the group. */}
        <svg aria-hidden="true" viewBox="0 0 300 20" preserveAspectRatio="none" className="block h-4 w-full text-black/35">
          <path d="M50 0V10M150 0V10M250 0V10M50 10H250M150 10V20" fill="none" stroke="currentColor" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
        </svg>
        <div className={`${BOX} bg-[#111] py-2.5 text-white`}>
          <p className="text-[15px] font-semibold">Consolidated group economics</p>
          <p className="mt-0.5 text-[12px] text-white/80">Recurring external revenue · Operating leverage</p>
        </div>
      </div>
      <div className="mt-2.5 rounded-xl border border-black/15 bg-[#f6f6f4] px-3 py-2.5 text-center">
        <p className="text-[13px] font-semibold">Member law firms, outside the group</p>
        <p className="text-fg-mid mt-0.5 text-[12px] leading-snug">Lawyer-owned, with professional control retained. Each works with its Firm-MSO.</p>
      </div>
      <figcaption id="enterprise-cap" className="text-fg-mid mt-2 text-[12px]">
        Each Firm-MSO has its own management and P&amp;L. Conceptual structure, not the number of Firm-MSOs; the dashed line marks what Spaarke owns.
      </figcaption>
    </figure>
  );
}

const CARD_SM = "border-line min-w-0 rounded-2xl border bg-white p-5";
const CARD_LG = "border-line flex min-w-0 flex-col rounded-2xl border bg-white p-5 sm:p-6";
const CARD_H = "text-fg-mid text-[12px] font-semibold tracking-[0.08em] uppercase";
const CARD_TITLE = "mt-3 text-[20px] leading-snug font-semibold";
const FIGURE = "font-display mt-2 text-[34px] leading-none font-medium tracking-tight tabular-nums sm:text-[38px]";
const MORE = "mt-auto border-line block border-t pt-4 text-[15px] font-semibold text-[#2f4bc0] underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2f4bc0]";
const STATUS_PILL = "shrink-0 rounded-full border border-[#b78a1e]/50 bg-[#fdf6e3] px-2 py-0.5 text-[11px] font-semibold tracking-[0.04em] text-[#6b4f0a] uppercase";

/**
 * At a glance (Ralph's directive, 2026-12-10), from the approved
 * `opportunity` material: the round (the one dark tile) and three figure
 * tiles, the capitalization strategy, then Capital deployment and Enterprise
 * value creation. Two columns whenever the content pane is 600px or wider,
 * one below. A figure the material marks illustrative carries the label, and
 * a pending one says so instead of a number; nothing here is a default or an
 * estimate. The links open the lab's existing views on the published case.
 */
export function OpportunitySection({ view, shown }: { view: InvestorView; shown: Shown }) {
  const o = parseOpportunity(view.material.opportunity.text);
  if (!hasOpportunity(o)) return null;
  const lab = (v: string) => pitchHref({ kind: "lab", view: v }, shown);
  const funding = shown.lab ? lab("funding") : null;
  const enterprise = shown.lab ? lab("scale") : null;
  const sustainability = shown.lab ? lab("network") : null;
  const s = o.strategy;
  return (
    <section id="opportunity" aria-labelledby="opportunity-h" className={SECTION}>
      <div className={PANEL}>
        <h2 id="opportunity-h" className={H2}>
          At a glance
        </h2>
        {o.lead && <p className="text-fg-mid mt-1.5 text-[16px]">{o.lead}</p>}
        <div className="mt-5 grid gap-3.5 @min-[600px]:grid-cols-2">
          {(o.raise || o.round) && (
            <div className="min-w-0 rounded-2xl bg-[#111] p-5 text-white">
              <h3 className="text-[12px] font-semibold tracking-[0.08em] text-white/70 uppercase">{o.raiseLabel ?? "The round"}</h3>
              {o.raise && <p className={FIGURE}>{o.raise}</p>}
              {o.round && <p className="mt-2 text-[14px] text-white/75">{o.round}</p>}
            </div>
          )}
          {o.metrics.map((m) => (
            <div key={m.label} className={CARD_SM}>
              <div className="flex items-start justify-between gap-2">
                <h3 className={CARD_H}>{m.label}</h3>
                {m.status === "illustrative" && <span className={STATUS_PILL}>Illustrative</span>}
              </div>
              {m.status === "pending" ? (
                <p className="font-display text-fg-mid mt-3 text-[22px] leading-tight font-medium">Pending financial plan</p>
              ) : (
                <p className={FIGURE}>{m.value}</p>
              )}
              {m.caption && <p className="text-fg-mid mt-2 text-[14px]">{m.caption}</p>}
            </div>
          ))}
          {hasStrategy(o) && (
            <div className={`${CARD_LG} @min-[600px]:col-span-2`}>
              <h3 className={EYEBROW}>The capitalization strategy</h3>
              {s.title && <p className={CARD_TITLE}>{s.title}</p>}
              {s.text && <p className="text-fg-mid mt-2 max-w-3xl text-[16px] leading-relaxed">{s.text}</p>}
              {s.phases.length > 0 && (
                <ol className="border-line mt-5 grid gap-5 border-t pt-5 @min-[600px]:grid-cols-3">
                  {s.phases.map((p) => (
                    <li key={p.name} className="min-w-0">
                      <p className="text-[16px] font-semibold text-[#2f4bc0]">{p.name}</p>
                      {p.text && <p className="text-fg-mid mt-1.5 text-[15px] leading-relaxed">{p.text}</p>}
                    </li>
                  ))}
                </ol>
              )}
              {(sustainability || s.note) && (
                <div className="border-line mt-5 border-t pt-4">
                  {sustainability && (
                    <a href={sustainability} className="text-[15px] font-semibold text-[#2f4bc0] underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2f4bc0]">
                      Explore the path to financial sustainability <span aria-hidden="true">→</span>
                    </a>
                  )}
                  {s.note && <p className={`text-fg-mid text-[14px] ${sustainability ? "mt-2" : ""}`}>{s.note}</p>}
                </div>
              )}
            </div>
          )}
          {o.uses.length > 0 && (
            <div className={CARD_LG}>
              <h3 className={CARD_H}>Capital deployment</h3>
              {o.usesTitle && <p className={CARD_TITLE}>{o.usesTitle}</p>}
              <UseOfFunds uses={o.uses} center={o.raise} />
              {o.usesNote && <p className="text-fg-mid mt-4 text-[14px] leading-relaxed">{o.usesNote}</p>}
              <div className="mt-6 flex flex-1 flex-col">
                {funding && (
                  <a href={funding} className={MORE}>
                    Explore capital deployment <span aria-hidden="true">→</span>
                  </a>
                )}
              </div>
            </div>
          )}
          {(o.values.length > 0 || o.goals.length > 0) && (
            <div className={CARD_LG}>
              <h3 className={CARD_H}>{o.values.length ? "Enterprise value creation" : "Two-year goals"}</h3>
              {o.values.length > 0 && o.valuesTitle && <p className={CARD_TITLE}>{o.valuesTitle}</p>}
              {o.values.length > 0 && <EnterpriseDiagram />}
              <ul className="mt-5 grid gap-3">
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
                {enterprise && (
                  <a href={enterprise} className={MORE}>
                    Explore enterprise economics <span aria-hidden="true">→</span>
                  </a>
                )}
              </div>
            </div>
          )}
        </div>
        {o.note && <p className="text-fg-mid mt-4 text-[13px] leading-relaxed">{o.note}</p>}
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
