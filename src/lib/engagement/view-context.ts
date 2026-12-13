import { investorViewsV5 } from "@/components/scenario/investor/views-v5";
import { INVESTOR_VIEW_IDS, investorViews, type InvestorViewId } from "@/components/scenario/investor/views";
import { INVESTOR_REPORTS } from "@/lib/reports/reports";
import { OPTION_AXES } from "@/lib/scenario/axis-options";
import type { OptionAxis } from "@/lib/scenario/catalog";

/**
 * The view the participant is on when they ask the assistant (Engagement
 * Method FR-28, contract C5). The workspace shell sends it with each
 * question; the chat route keeps it only when it names a view this
 * participant may see, so the assistant never learns of a view they cannot
 * open (no diligence before Spaarke opens it, no lab before a set is
 * published, never the staff-only dilution view).
 *
 * Only the view's name goes to the model: never the participant's scenario,
 * inputs or figures (task 016 acceptance). In the lab that includes the
 * report and exhibit on screen and the scenario bar's selections (BP-03 task
 * 034): option names, never their values.
 */

export const WORKSPACE_VIEWS = ["overview", "thesis", "lab", "fit", "diligence", "meet"] as const;
export type WorkspaceView = (typeof WORKSPACE_VIEWS)[number];

export type LabSelection = Partial<Record<OptionAxis, string>>;

export type ViewContext = {
  view: WorkspaceView;
  slide?: number;
  labView?: InvestorViewId;
  /** The lab's report (R0 to R5; never the staff-only R6). */
  report?: string;
  /** An exhibit of that report, when one is in focus. */
  exhibit?: string;
  /** The scenario bar's selections: option ids the participant may choose. */
  selection?: LabSelection;
};

export type LabOptionNames = Partial<Record<OptionAxis, { id: string; label: string }[]>>;

/** What this participant may see, from the server's own records. */
export type ViewAllowance = {
  lab: boolean;
  diligence: boolean;
  slides: number;
  /** The scenario bar options the participant is served; a selection outside them is dropped. */
  labOptions?: LabOptionNames;
};

/** The lab reports a participant may be on: those for investors (R6 is staff-only until released, decision M6). */
const PARTICIPANT_REPORTS = INVESTOR_REPORTS.filter((r) => r.audiences.includes("investor"));

const AXIS_NAMES: Record<OptionAxis, string> = { profile: "firm profile", scenario: "business scenario", investment: "investment case" };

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
  if (view === "lab") {
    const report = PARTICIPANT_REPORTS.find((x) => x.reportId === r.report);
    if (report) {
      out.report = report.reportId;
      if (typeof r.exhibit === "string" && report.exhibits.includes(r.exhibit)) out.exhibit = r.exhibit;
    }
    const sel = r.selection && typeof r.selection === "object" && !Array.isArray(r.selection) ? (r.selection as Record<string, unknown>) : null;
    if (sel) {
      const selection: LabSelection = {};
      for (const axis of OPTION_AXES) {
        const id = sel[axis];
        if (typeof id === "string" && allow.labOptions?.[axis]?.some((o) => o.id === id)) selection[axis] = id;
      }
      if (Object.keys(selection).length) out.selection = selection;
    }
  }
  return out;
}

/** The lab views as the assistant may name and cite them: titles and descriptions, no figures. */
export function labViewList(edition: "v4" | "v5" = "v4"): { id: InvestorViewId; title: string; description: string }[] {
  // The same view ids in both editions; the v5 descriptions use the commercial-v2 wording (BP-02 FR-81).
  return (edition === "v5" ? investorViewsV5 : investorViews).map((v) => ({ id: v.id, title: v.title, description: v.description }));
}

/** One line for the reader's turn: where they are. `labOptions` names the selected options. */
export function describeViewContext(c: ViewContext, slideAlt?: string, labOptions?: LabOptionNames): string {
  if (c.view === "thesis" && c.slide) return `The reader is on the Our Pitch view, looking at slide ${c.slide} of the deck${slideAlt ? ` (${slideAlt})` : ""}.`;
  if (c.view === "lab" && (c.labView || c.report || c.selection)) {
    const report = c.report ? PARTICIPANT_REPORTS.find((x) => x.reportId === c.report) : undefined;
    const v = c.labView ? investorViews.find((x) => x.id === c.labView) : undefined;
    const where = [
      report ? `on the "${report.title}" report (${report.question})` : "",
      c.exhibit ? `looking at the ${c.exhibit} exhibit` : "",
      c.labView ? (report ? `with the "${v?.title ?? c.labView}" model open as evidence` : `on the "${v?.title ?? c.labView}" view`) : "",
    ].filter(Boolean);
    const picked = OPTION_AXES.flatMap((axis) => {
      const id = c.selection?.[axis];
      const label = id ? labOptions?.[axis]?.find((o) => o.id === id)?.label : undefined;
      return label ? [`${AXIS_NAMES[axis]} "${label}"`] : [];
    });
    return `The reader is in the Scenario Lab${where.length ? `, ${where.join(", ")}` : ""}.${picked.length ? ` Their scenario bar shows ${picked.join(", ")}.` : ""} You do not see their assumptions or results.`;
  }
  return `The reader is on the ${VIEW_LABELS[c.view]} view.`;
}
