import type { ReactNode } from "react";
import { PrivateFrame, Shell } from "@/components/engagement/Shell";
import type { SecondaryItem } from "@/components/engagement/AccountMenu";
import { investorWorkspace, workspaceParticipants } from "@/components/engagement/investor-workspace";
import { InvestorAssistant } from "@/components/engagement/InvestorAssistant";

/**
 * The private layout for the investor workspace (Engagement Method FR-13;
 * contract C3). No public header, announcement bar or audience toggle: with a
 * session, the workspace shell with the assistant as its companion; without
 * one, the sign-in and claim pages in the same private frame.
 */
export default async function InvestorLayout({ children }: { children: ReactNode }) {
  const ws = await investorWorkspace();
  if (!ws) return <PrivateFrame home="/investor">{children}</PrivateFrame>;

  const { actor, view, shown } = ws;
  const secondary: SecondaryItem[] = [
    { id: "share", label: "Share", href: "#share" },
    // With Spaarke's chat in the pane, the visitor's own AI is a section of the page.
    ...(shown.chat && shown.ai ? [{ id: "own-ai", label: "Use your own AI", href: "#ai" }] : []),
  ];

  return (
    <Shell
      type={actor.engagement.type}
      engagementName={actor.engagement.name}
      participants={await workspaceParticipants(actor)}
      // The page's progress strip shows the phase and its next step today; the
      // stage card takes over when Phase 1 splits the page into views.
      stage={null}
      // One view today; Phase 1 adds overview, thesis, lab, fit, diligence, meet.
      nav={[]}
      secondary={secondary}
      assistant={<InvestorAssistant view={view} shown={shown} />}
    >
      {children}
    </Shell>
  );
}
