import type { CSSProperties, ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { SpaarkeMark } from "@/components/SpaarkeMark";
import type { Participant, ProgramType } from "@/lib/engagement/records";
import { Avatars } from "./Avatars";
import { StageCard, type Stage } from "./StageCard";
import { Footer } from "./Footer";
import { AccountMenu, SecondaryActions, type SecondaryItem } from "./AccountMenu";
import { Nav } from "./Nav";
import { StickyBar } from "./StickyBar";
import { AI_DOCK_ID } from "./ai-dock";

export type ShellProps = {
  type: ProgramType;
  engagementName: string;
  participants: Participant[];
  stage: Stage | null;
  /** A program's own stage card in place of the generic one (the investor's progress strip). */
  stageCard?: ReactNode;
  /** Per program type; Phase 1 investor: overview, thesis, lab, fit, diligence, meet. */
  nav: { id: string; label: string; href: string }[];
  /** Share, Use your own AI. */
  secondary: SecondaryItem[];
  /** The companion (AiPane). */
  assistant: ReactNode;
  children: ReactNode;
};

const TYPE_LABEL: Record<ProgramType, string> = {
  investor: "Investor",
  member: "Member",
  corporate: "Client",
};

/** Where each program's workspace starts. */
const HOME: Record<ProgramType, string> = {
  investor: "/investor",
  member: "/member",
  corporate: "/legal",
};

/**
 * Private routes render inside the root layout, which draws the public site's
 * banner, header and footer. While a private frame is on the page they are
 * not shown, so a workspace has no public navigation (FR-13).
 */
const HIDE_PUBLIC_CHROME = [
  "body:has([data-private-frame]) [data-site-header]",
  "body:has([data-private-frame]) div:has(+ [data-site-header])",
  "body:has([data-private-frame]) #main-content ~ footer",
].join(",") + "{display:none!important}";

/** Without a top bar held at the top, the frame's sticky parts sit at the top of the window. */
const NO_SITE_HEADER = { "--site-h": "0px" } as CSSProperties;

/**
 * The workspace's sticky top bar is about 92px tall on a wide screen (the
 * site header's height); StickyBar measures it once the page runs, so the
 * page's sticky parts rest under it from the first paint.
 */
const BAR_HEIGHT = { "--site-h": "92px" } as CSSProperties;

/** The white wordmark at the public site header's size; on a phone the spark alone, so the people and the menu fit. */
function Mark({ home }: { home: string }) {
  return (
    <Link
      href={home}
      aria-label="Spaarke, workspace home"
      className="focus-visible:ring-cta-blue flex shrink-0 items-center rounded-sm focus-visible:ring-2 focus-visible:outline-none"
    >
      <Image src="/brand/logos/spaarke-logo-white.svg" alt="" width={186} height={50} priority className="hidden h-11 w-auto sm:block md:h-12" />
      <SpaarkeMark className="h-auto w-[30px] sm:hidden" />
    </Link>
  );
}

/** The public site header's look: black, the white wordmark, a hairline under it. */
const BAR = "bg-bg border-line border-b";
/** The site header's padding from a tablet up; tighter on a phone, where the views take a second row. */
const BAR_ROW = "mx-auto flex max-w-[1480px] items-center px-5 py-3 sm:px-8 sm:py-[21px] md:py-[26px] xl:px-12";

/**
 * The private frame without a workspace: sign-in and claim pages on a private
 * route. The Spaarke mark, the page, the small footer; no public navigation.
 */
export function PrivateFrame({ home, children }: { home: string; children: ReactNode }) {
  return (
    <div data-private-frame data-tone="light" style={NO_SITE_HEADER} className="text-fg flex flex-1 flex-col bg-[#f6f6f4]">
      <style href="engagement-private-chrome" precedence="default">
        {HIDE_PUBLIC_CHROME}
      </style>
      <div data-tone="dark" className={BAR}>
        <div className={BAR_ROW}>
          <Mark home={home} />
        </div>
      </div>
      <div className="flex-1">{children}</div>
      <Footer />
    </div>
  );
}

/**
 * The engagement workspace (Engagement Method FR-03, FR-13; contract C3): the
 * Spaarke mark, the engagement type and the people with access at the top
 * left, account and privacy controls at the right, the workspace navigation
 * and stage card, the view, the assistant as a companion beside it, and a
 * small footer. Rendered by the private layout, so the companion and its
 * conversation stay as the participant moves between views.
 */
export function Shell({ type, engagementName, participants, stage, stageCard, nav, secondary, assistant, children }: ShellProps) {
  const home = HOME[type];
  return (
    <div data-private-frame data-tone="light" style={BAR_HEIGHT} className="text-fg flex flex-1 flex-col bg-[#f6f6f4]">
      <style href="engagement-private-chrome" precedence="default">
        {HIDE_PUBLIC_CHROME}
      </style>
      <StickyBar dark className={`${BAR} sticky top-0 z-40`}>
        <div className={`${BAR_ROW} gap-3 sm:gap-4 lg:gap-8`}>
          <Mark home={home} />
          <p className="min-w-0 shrink-0 text-[13px] leading-tight">
            <span className="font-mono-display text-fg-low block text-[11px] tracking-[0.12em] uppercase">{TYPE_LABEL[type]}</span>
            <span className="text-fg-mid hidden max-w-[12rem] truncate sm:block">{engagementName}</span>
          </p>
          <Nav items={nav} home={home} inline />
          <div className="ml-auto flex shrink-0 items-center gap-2 sm:gap-3">
            <Avatars participants={participants} />
            <SecondaryActions items={secondary} />
            <AccountMenu secondary={secondary} />
          </div>
        </div>
        <Nav items={nav} home={home} />
      </StickyBar>
      <div className="mx-auto flex w-full max-w-[1480px] flex-1 items-start gap-8 px-5 sm:px-8 xl:gap-10 xl:px-12">
        <div className="min-w-0 flex-1">
          {(stageCard || stage) && (
            <div className="flex items-stretch gap-3 pt-6">
              <div className="min-w-0 flex-1">{stageCard ?? (stage && <StageCard stage={stage} />)}</div>
              {/* Where the folded assistant sits, labelled, at the top of the page (AiPane). */}
              <div id={AI_DOCK_ID} className="hidden shrink-0 empty:hidden lg:flex" />
            </div>
          )}
          {children}
        </div>
        {assistant}
      </div>
      <Footer />
    </div>
  );
}
