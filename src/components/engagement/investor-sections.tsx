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
import { ReadTracker } from "@/components/investor/ReadTracker";
import { FitQuestions } from "@/components/investor/FitQuestions";
import { MoreInfoCard } from "@/components/investor/MoreInfoCard";
import { fitTexts } from "@/lib/market/investor-answers";
import { Markdown } from "@/components/investor/Markdown";
import { ShareForm } from "@/components/investor/ShareForm";
import { EmailMyLink } from "@/components/investor/EmailMyLink";
import QRCode from "qrcode";
import { connectorBase, OwnAi } from "@/components/engagement/InvestorAssistant";
import type { Shown } from "@/components/engagement/investor-workspace";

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

/** The founder: the welcome video and the bio. */
export function FounderSection({ view, shown }: { view: InvestorView; shown: Shown }) {
  const bio = view.material.bio.text.trim();
  return (
    <section id="founder" aria-labelledby="founder-h" className={SECTION}>
      <h2 id="founder-h" className={H2}>
        A word from Ralph
      </h2>
      {shown.video && (
        <div id="video" className="mt-6 scroll-mt-6">
          <VideoPlayer firstName={view.firstName} />
        </div>
      )}
      {bio && (
        <div className="mt-10">
          <h3 className="text-lg font-semibold">About Ralph</h3>
          <Markdown text={bio} className="mt-3" />
        </div>
      )}
    </section>
  );
}

/** The deck and the overview text. */
export function BriefSection({ view }: { view: InvestorView }) {
  const overview = view.material.overview.text.trim();
  return (
    <section id="overview" aria-labelledby="overview-h" className={SECTION}>
      <h2 id="overview-h" className={H2}>
        Spaarke in brief
      </h2>
      {view.slides && (
        <div className="mt-6">
          <h3 id="deck-h" className="sr-only">
            The deck
          </h3>
          <DeckViewer initial={view.slides} hasPdf={view.hasDeck} />
        </div>
      )}
      {(overview || !view.slides) && (
        <div className={view.slides ? "mt-8" : "mt-6 grid gap-8 2xl:grid-cols-[minmax(0,1fr)_260px]"}>
          <div className="min-w-0">
            {overview && (
              <ReadTracker>
                <Markdown text={view.material.overview.text} />
              </ReadTracker>
            )}
          </div>
          {!view.slides && (
            <div className="border-line h-fit rounded-2xl border bg-white p-6">
              <h3 id="deck-h" className="text-[17px] font-semibold">
                The deck
              </h3>
              {view.hasDeck ? (
                <>
                  <p className="text-fg-mid mt-2 text-[15px] leading-relaxed">The full investor presentation, as a PDF.</p>
                  <DeckActions />
                </>
              ) : (
                <p className="text-fg-mid mt-2 text-[15px]">The deck will be here shortly.</p>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}

/**
 * The fit questionnaire, this participant's own answers, with its texts from
 * the approved `fit_questions` material over the standard ones (FR-23).
 */
export function FitSection({ view, informational = false }: { view: InvestorView; informational?: boolean }) {
  return <FitQuestions initial={view.answers} initialResult={view.fitResult} texts={fitTexts(view.material.fit_questions.text)} informational={informational} />;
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
