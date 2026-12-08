import type { Metadata } from "next";
import { currentClaim, currentInvestor } from "@/lib/market/investor-session";
import { actorFor, authorize, introductory } from "@/lib/engagement/authorize";
import { createTransferCode } from "@/lib/engagement/transfer";
import { emailDomain } from "@/lib/market/shared-inbox";
import {
  loadInvestorView,
  type InvestorView,
} from "@/lib/market/investor-page";
import { loadGraphFlow } from "@/lib/meet/graph-flow";
import { investorWindowDays } from "@/lib/meet/config";
import { getBookingsPageUrl } from "@/lib/bookings";
import { ASK_PROVIDER_LABEL, ASK_PROVIDERS, askLink } from "@/lib/ask-ai";
import { MeetBookingFlow } from "@/components/meet/MeetBookingFlow";
import { InvestorSignIn } from "@/components/investor/InvestorSignIn";
import { EmailLinkForm, RequestAccessForm, SignInFootnote } from "@/components/investor/SignInForms";
import { ClaimForm } from "@/components/investor/ClaimForm";
import { SessionRenew } from "@/components/investor/SessionRenew";
import {
  ProgressStrip,
  type NextStep,
} from "@/components/investor/ProgressStrip";
import {
  HeaderOffset,
  OpenOnHash,
  SectionTags,
  type SectionTag,
} from "@/components/investor/SectionTags";
import { AiPane } from "@/components/investor/AiPane";
import { VideoPlayer } from "@/components/investor/VideoPlayer";
import { DeckActions } from "@/components/investor/DeckActions";
import { DeckViewer } from "@/components/investor/DeckViewer";
import { ReadTracker } from "@/components/investor/ReadTracker";
import { FitCard } from "@/components/investor/FitCard";
import { Markdown } from "@/components/investor/Markdown";
import { SignOut } from "@/components/investor/SignOut";
import { PhoneBar } from "@/components/investor/PhoneBar";
import { ShareForm } from "@/components/investor/ShareForm";
import { ChatPanel } from "@/components/investor/ChatPanel";
import { ConnectorCard } from "@/components/investor/ConnectorCard";
import { EmailMyLink } from "@/components/investor/EmailMyLink";
import QRCode from "qrcode";
import { headers } from "next/headers";
import { siteBase } from "@/lib/market/investor-api";
import { investorChatEnabled } from "@/lib/market/investor-chat-log";
import { homeHero } from "@/content/home/r2";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Your investor page",
  robots: { index: false, follow: false, nocache: true },
  referrer: "no-referrer",
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const H2 = "font-display text-[28px] font-medium tracking-tight sm:text-[36px]";
// Sections land below the sticky site header and the row of section tags.
const SECTION = "scroll-mt-[calc(var(--site-h,88px)+72px)] pt-16";
const NOT_YET =
  "text-fg-mid mt-6 rounded-2xl border border-dashed border-black/20 bg-white/60 p-6 text-[15px]";

/** Which sections the page shows: each appears once its material exists (task 020). */
type Shown = {
  founder: boolean;
  video: boolean;
  overview: boolean;
  round: boolean;
  ai: boolean;
  chat: boolean;
};

function shownSections(view: InvestorView): Shown {
  const m = view.material;
  const has = (t: string) => Boolean(t.trim());
  return {
    founder: view.hasVideo || has(m.bio.text),
    video: view.hasVideo,
    overview: has(m.overview.text) || view.hasDeck || Boolean(view.slides),
    // At a glance, the full terms and the fit question go together.
    round: has(m.summary.text) || has(m.memo.text),
    ai:
      has(m.overview.text) ||
      has(m.bio.text) ||
      has(m.memo.text) ||
      has(m.qa.text),
    // The chat needs material to answer from, and goes live with its privacy section (FR-19).
    chat:
      investorChatEnabled() &&
      (has(m.overview.text) ||
        has(m.memo.text) ||
        has(m.qa.text) ||
        has(m.deck_text.text)),
  };
}

/** The section tags, for the sections this page shows, in the order they appear on it. */
function sectionTags(shown: Shown): SectionTag[] {
  const tags: (SectionTag | false)[] = [
    shown.round && { id: "round", label: "Raise" },
    shown.founder && { id: "founder", label: "Founder" },
    shown.overview && { id: "overview", label: "Brief" },
    shown.round && { id: "fit", label: "Fit" },
    { id: "book", label: "Meet" },
    { id: "share", label: "Share" },
  ];
  return tags.filter((t): t is SectionTag => Boolean(t));
}

/** The current phase's button, pointed at a section that is on the page. */
function nextStep(view: InvestorView, shown: Shown): NextStep | undefined {
  const c = view.phases.find((p) => p.current);
  if (!c) return undefined;
  let href = c.href;
  let cta = c.cta;
  if (href === "#round" && !shown.round) {
    href = shown.founder ? "#founder" : shown.overview ? "#overview" : undefined;
  }
  if (href === "#fit" && !shown.round) href = undefined;
  if (!href) cta = undefined;
  return { name: c.name, text: c.text, cta, href };
}

/**
 * The reCAPTCHA site key for this page's forms, only when the server checks
 * the answer. The build bakes the site key in, so without this a preview with
 * the secret removed would still run a widget that fails on its address.
 */
function captchaSiteKey(): string {
  return process.env.RECAPTCHA_SECRET_KEY ? (process.env.RECAPTCHA_SITE_KEY ?? "") : "";
}

function SignInPage({ unknownLink }: { unknownLink: boolean }) {
  const key = captchaSiteKey();
  return (
    <div className="mx-auto max-w-3xl px-6 py-16 sm:py-24">
      <h1 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">
        Your investor page
      </h1>
      <p className="text-fg-mid mt-3 max-w-xl text-base leading-relaxed">
        Enter your email and we&rsquo;ll send you a link that opens your page.
        No password needed.
      </p>
      {unknownLink && (
        <p className="text-fg-mid mt-3 max-w-xl text-sm">
          That link is not active. Enter your email and we&rsquo;ll send you a
          new one.
        </p>
      )}
      <div className="mt-10">
        <EmailLinkForm recaptchaSiteKey={key} />
      </div>

      <details className="border-line group mt-12 max-w-md border-t pt-6">
        <summary className="text-fg-mid hover:text-fg cursor-pointer text-[15px] font-medium">
          Have a code from your invitation?
        </summary>
        <div className="mt-6">
          <InvestorSignIn recaptchaSiteKey={key} unknownLink={false} footnote={false} />
        </div>
      </details>

      <section
        id="request"
        aria-labelledby="request-h"
        className="border-line mt-12 scroll-mt-28 border-t pt-10"
      >
        <h2 id="request-h" className="text-xl font-semibold tracking-tight">
          Don&rsquo;t have access yet?
        </h2>
        <p className="text-fg-mid mt-2 mb-6 max-w-xl text-[15px] leading-relaxed">
          Tell us who you are and Ralph will be in touch. If someone shared
          this page with you, let us know who.
        </p>
        <RequestAccessForm recaptchaSiteKey={key} />
      </section>

      <div className="mt-12 max-w-xl">
        <SignInFootnote />
      </div>
    </div>
  );
}

/**
 * A shared inbox's link (investor raise FR-27): the page asks for the
 * person's own work email and shows nothing else.
 */
function ClaimPage({ sharedEmail }: { sharedEmail: string }) {
  const domain = emailDomain(sharedEmail) ?? "yourfirm.com";
  return (
    <div className="mx-auto max-w-3xl px-6 py-16 sm:py-24">
      <h1 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">
        Please use your direct email
      </h1>
      <p className="text-fg-mid mt-3 max-w-xl text-base leading-relaxed">
        This invitation went to {sharedEmail}, an inbox that several people
        share. Each person gets their own page, so enter your name and work
        email and we will send you your personal link.
      </p>
      <div className="mt-10">
        <ClaimForm
          recaptchaSiteKey={captchaSiteKey()}
          domain={domain}
        />
      </div>
    </div>
  );
}

async function BookSection({ view }: { view: InvestorView }) {
  const graph = await loadGraphFlow("investor.page", {
    windowDays: investorWindowDays(),
  });
  const bookingsUrl = graph ? null : getBookingsPageUrl();
  return (
    <section id="book" aria-labelledby="book-h" className={SECTION}>
      <h2 id="book-h" className={H2}>
        Book an intro call
      </h2>
      <p className="text-fg-mid mt-3 max-w-2xl text-[17px] leading-relaxed">
        A call with Ralph on Microsoft Teams. Choose a time and you will receive
        a calendar invitation.
      </p>
      {graph ? (
        <MeetBookingFlow
          initialSlots={graph.slots}
          durationMinutes={graph.durationMinutes}
          recaptchaSiteKey={captchaSiteKey()}
          compact
          split
          availabilityUrl="/api/meet/availability?for=investor"
          idPrefix="inv-book"
          prefill={{
            name: view.name,
            email: view.email,
            organization: view.organization,
          }}
          lockIdentity
        />
      ) : bookingsUrl ? (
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
      ) : (
        <p className={NOT_YET}>
          Online booking is not available right now. Reply to your invitation
          and Ralph will propose times.
        </p>
      )}
    </section>
  );
}


/** The connector address with the member's own connector key (Engagement Method FR-07); null when turned off. */
async function connectorUrl(view: InvestorView): Promise<string | null> {
  return view.connectorKey ? `${await connectorBase()}/mcp/i/${view.connectorKey}` : null;
}

/** The host this page was asked for, so a preview environment's page gives its own connector address. */
async function connectorBase(): Promise<string> {
  return siteBase(
    new Request("http://localhost/", { headers: await headers() }),
  );
}

/**
 * "Open this page on another device" (investor raise FR-29). On a computer, a
 * QR code of the personal link: the phone's camera opens the page there,
 * signed in. Everywhere, "Email me my link". The QR code is drawn on the
 * server, so the key goes nowhere else.
 */
async function OtherDevice({ view }: { view: InvestorView }) {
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
        aria-label="QR code of your personal link"
        dangerouslySetInnerHTML={{ __html: svg }}
      />
      <div className="min-w-0">
        <h3 className="text-[17px] font-semibold">
          <span className="hidden sm:inline">Open this page on your phone</span>
          <span className="sm:hidden">Open this page on your computer</span>
        </h3>
        <p className="text-fg-mid mt-1.5 mb-4 text-[15px] leading-relaxed">
          <span className="hidden sm:inline">
            Point your phone&rsquo;s camera at the code to open your page there,
            already signed in. Or email yourself the link.
          </span>
          <span className="sm:hidden">
            Email yourself the link, then open it on your computer. It signs
            you in there too.
          </span>
        </p>
        <EmailMyLink />
      </div>
    </div>
  );
}

/**
 * The links that open the visitor's own assistant with the material, and the
 * personal connector. In the AI pane when the page's own chat is off; a
 * section of the page when the chat fills the pane.
 */
async function OwnAi({ view, inPane }: { view: InvestorView; inPane: boolean }) {
  return (
    <div className={inPane ? "min-h-0 flex-1 overflow-y-auto overscroll-contain p-5" : "mt-6"}>
      {inPane && (
        <p className="text-fg-mid text-[15px] leading-relaxed">
          Ask your own assistant about Spaarke. Each link opens it with a
          prompt that reads the investor material, prepared for you.
        </p>
      )}
      <div className={inPane ? "mt-4 flex flex-col gap-2.5" : "border-line rounded-2xl border bg-white p-6"}>
        {!inPane && (
          <h3 className="text-[17px] font-semibold">Ask your assistant</h3>
        )}
        <div className={inPane ? "flex flex-col gap-2.5" : "mt-4 flex flex-wrap gap-3"}>
          {ASK_PROVIDERS.map((p) => (
            <a
              key={p}
              href={askLink(p, "investor-page", view.key)}
              target="_blank"
              rel="noopener noreferrer"
              className="border-line-strong inline-flex min-h-12 items-center justify-center rounded-full border px-6 text-sm font-medium hover:border-black"
            >
              Ask {ASK_PROVIDER_LABEL[p]}
            </a>
          ))}
        </div>
      </div>
      <ConnectorCard url={await connectorUrl(view)} />
    </div>
  );
}

/**
 * The investor page (investor raise FR-01 to FR-12). Without a session it
 * shows the email-and-code form; with one, the member's own page: a progress
 * line, the section tags, At a glance, the founder, the overview, the fit
 * question, booking and sharing, with the AI pane open beside them.
 */
export default async function InvestorPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const access = await currentInvestor();
  if (!access) {
    const claim = await currentClaim();
    if (claim) return <ClaimPage sharedEmail={claim.contact.email} />;
    return <SignInPage unknownLink={(await searchParams).link === "unknown"} />;
  }
  // Every section on this page is introductory material of the member's program (Engagement Method FR-04).
  const actor = await actorFor(access).catch(() => null);
  if (!actor || !authorize(actor, "read", introductory(access))) {
    return <SignInPage unknownLink={false} />;
  }

  const view = await loadInvestorView(actor.access);
  const m = view.material;
  const disclaimer = m.disclaimer.text.trim();
  const shown = shownSections(view);
  const summary = m.summary.text.trim();
  // The tagline's first line is the headline, the rest the line under it.
  // Without one, the home page's category and lead say what Spaarke is.
  const [taglineHead, ...taglineRest] = m.tagline.text.trim()
    ? m.tagline.text
        .trim()
        .split("\n")
        .map((l) => l.trim())
        .filter(Boolean)
    : [homeHero.category, homeHero.lead];
  const taglineSub = taglineRest.join(" ");
  const memo = m.memo.text.trim();
  const paneHasAi = shown.chat || shown.ai;

  return (
    <div data-tone="light" className="bg-[#f6f6f4] text-fg">
      <HeaderOffset />
      <SessionRenew />
      <div className="mx-auto flex max-w-[1480px] items-start gap-8 px-5 pb-32 sm:px-8 lg:pb-24 xl:gap-10 xl:px-12">
        <div className="w-full min-w-0 flex-1">
          <div className="pt-12 pb-8 sm:pt-16">
            <p className="text-fg-mid text-[13px] font-semibold tracking-[0.08em] uppercase">
              {view.campaignName} · Your private page
            </p>
            <h1 className="font-display mt-4 text-[40px] leading-[1.04] font-medium tracking-[-0.03em] sm:text-[56px]">
              Welcome, {view.firstName}.
            </h1>
            <p className="font-display mt-5 max-w-[760px] text-[24px] leading-snug font-medium tracking-tight sm:text-[30px]">
              {taglineHead}
              {taglineSub && (
                <span className="text-fg-mid mt-1 block text-[18px] leading-relaxed font-normal tracking-normal sm:text-[20px]">
                  {taglineSub}
                </span>
              )}
            </p>
            <div
              aria-hidden="true"
              className="mt-6 h-[2px] w-72 max-w-full"
              style={{
                background:
                  "linear-gradient(90deg,#000BFF 0%,#00F7FF 14%,#1AFF00 28%,#8CFF00 42%,#DBFF00 56%,#FFD200 70%,#FF9400 85%,#FF4600 100%)",
              }}
            />
            <p className="text-fg-mid mt-6 max-w-[640px] text-[18px] leading-relaxed">
              This page is yours: everything about Spaarke and the round, in
              one place. Ask the AI anything as you go, and tell us
              where you stand when you are ready.
            </p>
            <p className="text-fg-low mt-3 text-sm">
              Prepared for{" "}
              <span className="text-fg font-medium">{view.name}</span> ·{" "}
              <a
                href="#share-self"
                className="underline underline-offset-4 hover:text-black"
              >
                Not you? Get your own access
              </a>
            </p>
            <div className="mt-8">
              <ProgressStrip
                steps={view.phases.map((p) => ({
                  id: p.id,
                  n: p.n,
                  name: p.name,
                  text: p.text,
                  done: p.done,
                  at: p.at,
                  current: p.current,
                }))}
                stepsDone={view.phases.filter((p) => p.done).length}
                next={nextStep(view, shown)}
                notNow={view.notNow}
              />
            </div>
          </div>

          <SectionTags tags={sectionTags(shown)} />

          {shown.round && (
            <section id="round" aria-labelledby="round-h" className="scroll-mt-[calc(var(--site-h,88px)+72px)] pt-8">
              <div className="border-line rounded-2xl border bg-white p-6 sm:p-8">
                <p className="text-[13px] font-semibold tracking-[0.08em] text-[#2f4bc0] uppercase">
                  The raise
                </p>
                <h2 id="round-h" className="font-display mt-2 text-[26px] font-medium tracking-tight sm:text-[30px]">
                  At a glance
                </h2>
                {summary && <Markdown text={summary} className="mt-4" />}
                {memo && (
                  <details
                    id="terms"
                    open={!summary}
                    className="border-line group mt-6 border-t pt-5"
                  >
                    <summary className="text-cta-blue cursor-pointer list-none text-[15px] font-medium [&::-webkit-details-marker]:hidden">
                      <span className="group-open:hidden">Read the full terms</span>
                      <span className="hidden group-open:inline">Hide the full terms</span>
                    </summary>
                    <div className="mt-5">
                      <Markdown text={memo} />
                      {disclaimer && (
                        <p className="text-fg-low mt-6 text-[13px] leading-relaxed whitespace-pre-line">
                          {disclaimer}
                        </p>
                      )}
                    </div>
                  </details>
                )}
                {memo && <OpenOnHash detailsId="terms" hashes={["terms", "round"]} />}
              </div>
            </section>
          )}

          {shown.founder && (
            <section id="founder" aria-labelledby="founder-h" className={SECTION}>
              <h2 id="founder-h" className={H2}>
                A word from Ralph
              </h2>
              {shown.video && (
                <div id="video" className="mt-6 scroll-mt-[calc(var(--site-h,88px)+72px)]">
                  <VideoPlayer firstName={view.firstName} />
                </div>
              )}
              {m.bio.text.trim() && (
                <div className="mt-10">
                  <h3 className="text-lg font-semibold">About Ralph</h3>
                  <Markdown text={m.bio.text} className="mt-3" />
                </div>
              )}
            </section>
          )}

          {shown.overview && (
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
              {(m.overview.text.trim() || !view.slides) && (
                <div
                  className={
                    view.slides
                      ? "mt-8"
                      : "mt-6 grid gap-8 2xl:grid-cols-[minmax(0,1fr)_260px]"
                  }
                >
                  <div className="min-w-0">
                    {m.overview.text.trim() && (
                      <ReadTracker>
                        <Markdown text={m.overview.text} />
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
                          <p className="text-fg-mid mt-2 text-[15px] leading-relaxed">
                            The full investor presentation, as a PDF.
                          </p>
                          <DeckActions />
                        </>
                      ) : (
                        <p className="text-fg-mid mt-2 text-[15px]">
                          The deck will be here shortly.
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )}
            </section>
          )}

          {shown.round && (
            <section id="fit" aria-labelledby="fit-h" className={SECTION}>
              <h2 id="fit-h" className={H2}>
                Is it a fit?
              </h2>
              <p className="text-fg-mid mt-3 max-w-2xl text-[17px] leading-relaxed">
                Three short questions for Ralph. Each answer is saved as you go,
                and you can change it at any time.
              </p>
              <FitCard
                fit={view.fit}
                timing={view.timing}
                sentBefore={view.moreInfoSent}
              />
            </section>
          )}

          <BookSection view={view} />

          {shown.chat && shown.ai && (
            <section id="ai" aria-labelledby="ai-h" className={SECTION}>
              <h2 id="ai-h" className={H2}>
                Use your own AI
              </h2>
              <p className="text-fg-mid mt-3 max-w-2xl text-[17px] leading-relaxed">
                Prefer your own assistant? Each link opens it with a prompt
                that reads Spaarke&rsquo;s investor material, prepared for
                you. Or add Spaarke as a connector.
              </p>
              <OwnAi view={view} inPane={false} />
            </section>
          )}

          <section id="share" aria-labelledby="share-h" className={SECTION}>
            <h2 id="share-h" className={H2}>
              Share with a colleague
            </h2>
            <p className="text-fg-mid mt-3 max-w-2xl text-[17px] leading-relaxed">
              Know someone who should see this? Add them here and they get
              their own access.
            </p>
            <ShareForm
              recaptchaSiteKey={captchaSiteKey()}
              sharer={view.firstName}
            />
            <OtherDevice view={view} />
          </section>

          <footer className="border-line text-fg-low mt-20 border-t pt-8 text-[13px] leading-relaxed">
            {disclaimer && <p className="whitespace-pre-line">{disclaimer}</p>}
            <p className={disclaimer ? "mt-3" : ""}>
              This page and its link are personal to you. Please do not
              forward the link; use Share with a colleague instead.
            </p>
            <p className="mt-3">
              On a shared computer? <SignOut />
            </p>
          </footer>
        </div>

        {paneHasAi && (
          <div className="contents" id="ask">
            <AiPane title={shown.chat ? "Ask Spaarke AI" : "Ask your own AI"}>
              {shown.chat ? (
                <ChatPanel questions={view.questions} variant="pane" />
              ) : (
                <OwnAi view={view} inPane />
              )}
            </AiPane>
          </div>
        )}
      </div>
      <PhoneBar showAsk={paneHasAi} showBook />
    </div>
  );
}
