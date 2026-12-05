import type { Metadata } from "next";
import { currentClaim, currentInvestor } from "@/lib/market/investor-session";
import { emailDomain } from "@/lib/market/shared-inbox";
import {
  loadInvestorView,
  STAGE_ACTIONS,
  type InvestorView,
} from "@/lib/market/investor-page";
import { loadGraphFlow } from "@/lib/meet/graph-flow";
import { getBookingsPageUrl } from "@/lib/bookings";
import { ASK_PROVIDER_LABEL, ASK_PROVIDERS, askLink } from "@/lib/ask-ai";
import { MeetBookingFlow } from "@/components/meet/MeetBookingFlow";
import { InvestorSignIn } from "@/components/investor/InvestorSignIn";
import { ClaimForm } from "@/components/investor/ClaimForm";
import { SessionRenew } from "@/components/investor/SessionRenew";
import {
  ProgressRail,
  type NextStep,
} from "@/components/investor/ProgressRail";
import { VideoPlayer } from "@/components/investor/VideoPlayer";
import { DeckActions } from "@/components/investor/DeckActions";
import { ReadTracker } from "@/components/investor/ReadTracker";
import { FitForm } from "@/components/investor/FitForm";
import { MoreInfoForm } from "@/components/investor/MoreInfoForm";
import { Markdown } from "@/components/investor/Markdown";
import { SignOut } from "@/components/investor/SignOut";
import { PhoneBar } from "@/components/investor/PhoneBar";
import { ShareForm } from "@/components/investor/ShareForm";
import { ChatPanel } from "@/components/investor/ChatPanel";
import { ConnectorCard } from "@/components/investor/ConnectorCard";
import { headers } from "next/headers";
import { siteBase } from "@/lib/market/investor-api";
import { investorChatEnabled } from "@/lib/market/investor-chat-log";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Your investor page",
  robots: { index: false, follow: false, nocache: true },
  referrer: "no-referrer",
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const H2 = "font-display text-[28px] font-medium tracking-tight sm:text-[36px]";
const SECTION = "scroll-mt-6 pt-16 first:pt-0";
const NOT_YET =
  "text-fg-mid mt-6 rounded-2xl border border-dashed border-black/20 bg-white/60 p-6 text-[15px]";

/** Which sections the page shows: each appears once its material exists (task 020). */
type Shown = {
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
    video: view.hasVideo,
    overview: has(m.overview.text) || has(m.bio.text) || view.hasDeck,
    round: has(m.memo.text),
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

/** The next step's button, pointed at a section that is on the page. */
function nextStep(view: InvestorView, shown: Shown): NextStep | undefined {
  const c = view.current;
  if (!c) return undefined;
  const action = STAGE_ACTIONS[c.trigger];
  let href = action?.href;
  let cta = action?.cta;
  if (href === "#video" && !shown.video) {
    href = shown.overview ? "#overview" : shown.ai ? "#ai" : undefined;
    cta = href ? "Read the overview" : undefined;
  }
  if ((href === "#round" || href === "#more") && !shown.round)
    href = cta = undefined;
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
  return (
    <div className="mx-auto max-w-3xl px-6 py-16 sm:py-24">
      <h1 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">
        Your investor page
      </h1>
      <p className="text-fg-mid mt-3 max-w-xl text-base leading-relaxed">
        Open the personal link in your invitation, or enter the email and code
        it gives.
      </p>
      <div className="mt-10">
        <InvestorSignIn
          recaptchaSiteKey={captchaSiteKey()}
          unknownLink={unknownLink}
        />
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
  const graph = await loadGraphFlow("investor.page");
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

/**
 * The investor page (investor raise FR-01 to FR-12, layout B). Without a
 * session it shows the email-and-code form; with one, the member's own page:
 * the progress rail beside the video, overview, round, booking and AI links.
 */
/** The host this page was asked for, so a preview environment's page gives its own connector address. */
async function connectorBase(): Promise<string> {
  return siteBase(
    new Request("http://localhost/", { headers: await headers() }),
  );
}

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

  const view = await loadInvestorView(access);
  const m = view.material;
  const disclaimer = m.disclaimer.text.trim();
  const shown = shownSections(view);

  return (
    <div data-tone="light" className="bg-[#f6f6f4] text-fg">
      <div className="mx-auto max-w-[1240px] px-5 pb-32 sm:px-8 lg:px-12 lg:pb-24">
        <SessionRenew />
        <div className="pt-14 pb-10 sm:pt-[72px]">
          <p className="text-fg-mid text-[13px] font-semibold tracking-[0.08em] uppercase">
            {view.campaignName} · Your private page
          </p>
          <h1 className="font-display mt-5 text-[40px] leading-[1.04] font-medium tracking-[-0.03em] sm:text-[64px]">
            Welcome, {view.firstName}.
          </h1>
          <div
            aria-hidden="true"
            className="mt-7 h-[2px] w-72 max-w-full"
            style={{
              background:
                "linear-gradient(90deg,#000BFF 0%,#00F7FF 14%,#1AFF00 28%,#8CFF00 42%,#DBFF00 56%,#FFD200 70%,#FF9400 85%,#FF4600 100%)",
            }}
          />
          <p className="text-fg-mid mt-7 max-w-[640px] text-[19px] leading-relaxed">
            This page is yours: everything about Spaarke and the round, in one
            place. Watch, read and ask at your own pace, and tell us where you
            stand when you are ready.
          </p>
          <p className="text-fg-low mt-4 text-sm">
            Prepared for{" "}
            <span className="text-fg font-medium">{view.name}</span> ·{" "}
            <a
              href="#share-self"
              className="underline underline-offset-4 hover:text-black"
            >
              Not you? Get your own access
            </a>
          </p>
        </div>

        <div className="flex flex-col items-start gap-12 lg:flex-row">
          <ProgressRail
            steps={view.steps.map((s) => ({
              id: s.id,
              n: s.n,
              name: s.name,
              text: s.text,
              done: s.done,
              at: s.at,
              current: s.current,
            }))}
            stepsDone={view.stepsDone}
            next={nextStep(view, shown)}
            notNow={view.notNow}
          />

          <div className="w-full min-w-0 flex-1">
            {shown.video && (
              <section id="video" aria-labelledby="video-h" className={SECTION}>
                <h2 id="video-h" className={H2}>
                  A word from Ralph
                </h2>
                <div className="mt-6">
                  <VideoPlayer firstName={view.firstName} />
                </div>
              </section>
            )}

            {shown.overview && (
              <section
                id="overview"
                aria-labelledby="overview-h"
                className={SECTION}
              >
                <h2 id="overview-h" className={H2}>
                  Spaarke in brief
                </h2>
                <div className="mt-6 grid gap-8 xl:grid-cols-[minmax(0,1fr)_260px]">
                  <div className="min-w-0">
                    {m.overview.text.trim() && (
                      <ReadTracker>
                        <Markdown text={m.overview.text} />
                      </ReadTracker>
                    )}
                    {m.bio.text.trim() && (
                      <div className={m.overview.text.trim() ? "mt-10" : ""}>
                        <h3 className="text-lg font-semibold">About Ralph</h3>
                        <Markdown text={m.bio.text} className="mt-3" />
                      </div>
                    )}
                  </div>
                  <div
                    className="border-line h-fit rounded-2xl border bg-white p-6"
                  >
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
                </div>
              </section>
            )}

            {shown.chat && (
              <section id="ask" aria-labelledby="ask-h" className={SECTION}>
                <h2 id="ask-h" className={H2}>
                  Ask about Spaarke
                </h2>
                <ChatPanel questions={view.questions} />
              </section>
            )}

            {shown.round && (
              <section id="round" aria-labelledby="round-h" className={SECTION}>
                <h2 id="round-h" className={H2}>
                  The round
                </h2>
                <div className="mt-6">
                  <Markdown text={m.memo.text} />
                </div>
                <FitForm initial={view.fit} />
                <MoreInfoForm sentBefore={view.moreInfoSent} />
                {disclaimer && (
                  <p className="text-fg-low mt-6 text-[13px] leading-relaxed whitespace-pre-line">
                    {disclaimer}
                  </p>
                )}
              </section>
            )}

            <BookSection view={view} />

            {shown.ai && (
              <section id="ai" aria-labelledby="ai-h" className={SECTION}>
                <h2 id="ai-h" className={H2}>
                  Use your own AI
                </h2>
                <p className="text-fg-mid mt-3 max-w-2xl text-[17px] leading-relaxed">
                  Prefer your own assistant? Each link opens it with a prompt
                  that reads Spaarke&rsquo;s investor material, prepared for
                  you. Or add Spaarke as a connector, below.
                </p>
                <div className="border-line mt-6 rounded-2xl border bg-white p-6">
                  <h3 className="text-[17px] font-semibold">
                    Ask your assistant
                  </h3>
                  <div className="mt-4 flex flex-wrap gap-3">
                    {ASK_PROVIDERS.map((p) => (
                      <a
                        key={p}
                        href={askLink(p, "investor-page", view.key)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="border-line-strong inline-flex min-h-12 items-center rounded-full border px-6 text-sm font-medium hover:border-black"
                      >
                        Ask {ASK_PROVIDER_LABEL[p]}
                      </a>
                    ))}
                  </div>
                </div>
                <ConnectorCard
                  url={`${await connectorBase()}/mcp/i/${view.key}`}
                />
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
            </section>

            <footer className="border-line text-fg-low mt-20 border-t pt-8 text-[13px] leading-relaxed">
              {disclaimer && (
                <p className="whitespace-pre-line">{disclaimer}</p>
              )}
              <p className={disclaimer ? "mt-3" : ""}>
                This page and its link are personal to you. Please do not
                forward the link; use Share with a colleague instead.
              </p>
              <p className="mt-3">
                On a shared computer? <SignOut />
              </p>
            </footer>
          </div>
        </div>
        <PhoneBar
          askHref={shown.chat ? "#ask" : shown.ai ? "#ai" : undefined}
          showBook
        />
      </div>
    </div>
  );
}
