import type { ReactNode } from "react";
import { PrivateFrame, Shell } from "@/components/engagement/Shell";
import {
  investorNav,
  investorNextStep,
  investorSecondary,
  investorWorkspace,
  phaseHref,
  workspaceParticipants,
} from "@/components/engagement/investor-workspace";
import { hasAssistant, InvestorAssistant } from "@/components/engagement/InvestorAssistant";
import { ProgressStrip } from "@/components/investor/ProgressStrip";
import { SessionRenew } from "@/components/investor/SessionRenew";
import { VisitTracker } from "@/components/investor/VisitTracker";
import { PhoneBar } from "@/components/investor/PhoneBar";

/**
 * The private layout for the investor workspace (Engagement Method FR-13,
 * FR-20; contract C3). No public header, announcement bar or audience toggle:
 * with a session, the workspace shell with its views, the stage card and the
 * assistant as its companion, which keeps its conversation across views;
 * without one, the sign-in and claim pages in the same private frame.
 */
export default async function InvestorLayout({ children }: { children: ReactNode }) {
  const ws = await investorWorkspace();
  if (!ws) return <PrivateFrame home="/investor">{children}</PrivateFrame>;

  const { actor, view, shown } = ws;
  return (
    <Shell
      type={actor.engagement.type}
      engagementName={actor.engagement.name}
      participants={await workspaceParticipants(actor)}
      stage={null}
      // The investor's stage card is the progress strip: the current phase,
      // its next step, the four phases (each a link to its view) and the pause.
      stageCard={
        <ProgressStrip
          steps={view.phases.map((p) => ({ id: p.id, n: p.n, name: p.name, text: p.text, done: p.done, at: p.at, current: p.current, href: phaseHref(p.href, shown), cta: p.cta }))}
          stepsDone={view.phases.filter((p) => p.done).length}
          next={investorNextStep(view, shown)}
          notNow={view.notNow}
        />
      }
      nav={investorNav(shown)}
      secondary={investorSecondary(shown)}
      assistant={<InvestorAssistant view={view} shown={shown} />}
    >
      <SessionRenew />
      <VisitTracker />
      <div className="pb-32 lg:pb-24">{children}</div>
      {/* The informational view (FR-26) drops the booking prompt; Meet stays in the navigation. */}
      <PhoneBar showAsk={hasAssistant(shown)} showBook={!shown.informational} />
    </Shell>
  );
}
