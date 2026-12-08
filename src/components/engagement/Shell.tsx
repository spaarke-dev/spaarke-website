import type { CSSProperties, ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { SpaarkeMark } from "@/components/SpaarkeMark";
import type { Participant, ProgramType } from "@/lib/engagement/records";
import { Avatars } from "./Avatars";
import { StageCard, type Stage } from "./StageCard";
import { Footer } from "./Footer";
import { AccountMenu, SecondaryActions, type SecondaryItem } from "./AccountMenu";
import { StickyBar } from "./StickyBar";

export type ShellProps = {
  type: ProgramType;
  engagementName: string;
  participants: Participant[];
  stage: Stage | null;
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
 * The workspace's sticky top bar is 65px tall; StickyBar measures it once the
 * page runs, so the page's sticky parts rest under it from the first paint.
 */
const BAR_HEIGHT = { "--site-h": "65px" } as CSSProperties;

function Mark({ home }: { home: string }) {
  return (
    <Link
      href={home}
      aria-label="Spaarke, workspace home"
      className="focus-visible:ring-cta-blue flex shrink-0 items-center rounded-md focus-visible:ring-2 focus-visible:outline-none"
    >
      <Image
        src="/brand/logos/spaarke-logo-black.svg"
        alt=""
        width={186}
        height={50}
        priority
        className="hidden h-9 w-auto sm:block"
      />
      {/* On a phone the spark alone, so the people and the menu fit beside it. */}
      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-black sm:hidden">
        <SpaarkeMark className="h-auto w-[20px]" />
      </span>
    </Link>
  );
}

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
      <div className="border-line border-b bg-white/70">
        <div className="mx-auto flex max-w-[1480px] items-center px-5 py-3 sm:px-8 xl:px-12">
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
export function Shell({ type, engagementName, participants, stage, nav, secondary, assistant, children }: ShellProps) {
  const home = HOME[type];
  return (
    <div data-private-frame data-tone="light" style={BAR_HEIGHT} className="text-fg flex flex-1 flex-col bg-[#f6f6f4]">
      <style href="engagement-private-chrome" precedence="default">
        {HIDE_PUBLIC_CHROME}
      </style>
      <StickyBar className="border-line sticky top-0 z-40 border-b bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-[1480px] items-center gap-3 px-5 py-3 sm:gap-4 sm:px-8 xl:px-12">
          <Mark home={home} />
          <span aria-hidden="true" className="bg-line hidden h-6 w-px sm:block" />
          <p className="min-w-0 text-[13px] leading-tight">
            <span className="block font-semibold tracking-[0.06em] text-[#2f4bc0] uppercase">{TYPE_LABEL[type]}</span>
            <span className="text-fg-mid hidden max-w-[16rem] truncate sm:block">{engagementName}</span>
          </p>
          <Avatars participants={participants} />
          <div className="ml-auto flex shrink-0 items-center gap-2">
            <SecondaryActions items={secondary} />
            <AccountMenu secondary={secondary} />
          </div>
        </div>
        {nav.length > 0 && (
          <nav aria-label="Workspace" className="mx-auto max-w-[1480px] px-5 sm:px-8 xl:px-12">
            <ul className="flex gap-1 overflow-x-auto pb-2 [scrollbar-width:none]">
              {nav.map((n) => (
                <li key={n.id} className="shrink-0">
                  <Link
                    href={n.href}
                    className="text-fg-mid hover:text-fg focus-visible:ring-cta-blue inline-flex min-h-10 items-center rounded-full px-3 text-sm font-medium hover:bg-black/5 focus-visible:ring-2 focus-visible:outline-none"
                  >
                    {n.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        )}
      </StickyBar>
      <div className="mx-auto flex w-full max-w-[1480px] flex-1 items-start gap-8 px-5 sm:px-8 xl:gap-10 xl:px-12">
        <div className="min-w-0 flex-1">
          {stage && (
            <div className="pt-6">
              <StageCard stage={stage} />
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
