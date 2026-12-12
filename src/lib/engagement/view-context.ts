import { investorViewsV5 } from "@/components/scenario/investor/views-v5";
import { INVESTOR_VIEW_IDS, investorViews, type InvestorViewId } from "@/components/scenario/investor/views";

/**
 * The view the participant is on when they ask the assistant (Engagement
 * Method FR-28, contract C5). The workspace shell sends it with each
 * question; the chat route keeps it only when it names a view this
 * participant may see, so the assistant never learns of a view they cannot
 * open (no diligence before Spaarke opens it, no lab before a set is
 * published, never the staff-only dilution view).
 *
 * Only the view's name goes to the model: never the participant's scenario,
 * inputs or figures (task 016 acceptance).
 */

export const WORKSPACE_VIEWS = ["overview", "thesis", "lab", "fit", "diligence", "meet"] as const;
export type WorkspaceView = (typeof WORKSPACE_VIEWS)[number];

export type ViewContext = { view: WorkspaceView; slide?: number; labView?: InvestorViewId };

/** What this participant may see, from the server's own records. */
export type ViewAllowance = { lab: boolean; diligence: boolean; slides: number };

export const VIEW_LABELS: Record<WorkspaceView, string> = {
  overview: "Overview",
  thesis: "Our Pitch",
  lab: "Scenario Lab",
  fit: "Investment Fit",
  diligence: "Diligence",
  meet: "Let's Meet",
};

/** The workspace view a path shows, or null for a path outside the views (share, own AI). */
export function viewOfPath(pathname: string): WorkspaceView | null {
  const m = /^\/investor(?:\/([a-z-]+))?\/?$/.exec(pathname);
  if (!m) return null;
  if (!m[1]) return "overview";
  return m[1] !== "overview" && (WORKSPACE_VIEWS as readonly string[]).includes(m[1]) ? (m[1] as WorkspaceView) : null;
}

/**
 * Parse the context a request sends. Anything unknown, malformed or not
 * allowed is dropped, never an error: the question is still answered,
 * without a view.
 */
export function parseViewContext(raw: unknown, allow: ViewAllowance): ViewContext | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  const view = r.view;
  if (typeof view !== "string" || !(WORKSPACE_VIEWS as readonly string[]).includes(view)) return null;
  if (view === "lab" && !allow.lab) return null;
  if (view === "diligence" && !allow.diligence) return null;
  const out: ViewContext = { view: view as WorkspaceView };
  if (view === "thesis" && Number.isInteger(r.slide) && (r.slide as number) >= 1 && (r.slide as number) <= allow.slides) out.slide = r.slide as number;
  if (view === "lab" && typeof r.labView === "string" && (INVESTOR_VIEW_IDS as readonly string[]).includes(r.labView)) out.labView = r.labView as InvestorViewId;
  return out;
}

/** The lab views as the assistant may name and cite them: titles and descriptions, no figures. */
export function labViewList(edition: "v4" | "v5" = "v4"): { id: InvestorViewId; title: string; description: string }[] {
  // The same view ids in both editions; the v5 descriptions use the commercial-v2 wording (BP-02 FR-81).
  return (edition === "v5" ? investorViewsV5 : investorViews).map((v) => ({ id: v.id, title: v.title, description: v.description }));
}

/** One line for the reader's turn: where they are. */
export function describeViewContext(c: ViewContext, slideAlt?: string): string {
  if (c.view === "thesis" && c.slide) return `The reader is on the Our Pitch view, looking at slide ${c.slide} of the deck${slideAlt ? ` (${slideAlt})` : ""}.`;
  if (c.view === "lab" && c.labView) {
    const v = investorViews.find((x) => x.id === c.labView);
    return `The reader is in the Scenario Lab, on the "${v?.title ?? c.labView}" view. You do not see their assumptions or results.`;
  }
  return `The reader is on the ${VIEW_LABELS[c.view]} view.`;
}
