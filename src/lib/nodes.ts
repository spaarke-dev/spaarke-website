/**
 * Node telemetry (website v4 revision brief, page 17; 2026-12-08).
 *
 * A node is a section of a page with an id: the home "model", the /services
 * "financial-opportunity", the estimate's "how-the-estimate-works" and so on.
 * Events say which node a visitor saw, opened or acted in, so the site can
 * measure useful exploration rather than scrolling. Rules:
 * - No personal data and no financial values: the estimate reports which
 *   control moved, never its value.
 * - Each event fires once per node per page view (deduplicated here).
 * - The last node acted in is kept for the tab, so a form can say where the
 *   request came from (`lastNodeAction`).
 */
import { track } from "@/lib/analytics";
import type { PlausibleProps } from "@/types/plausible";

const LAST_KEY = "spaarke.node";
const AUDIENCE_KEY = "spaarke.audience";

const seen = new Set<string>();

/** Forget what fired on the previous page (call on route change). */
export function resetNodePage(): void {
  seen.clear();
  estimateTouched = null;
}

function once(key: string): boolean {
  if (seen.has(key)) return false;
  seen.add(key);
  return true;
}

function audience(): string {
  try {
    const a = localStorage.getItem(AUDIENCE_KEY);
    return a === "firm" || a === "corporate" ? a : "";
  } catch {
    return "";
  }
}

function base(node: string): PlausibleProps {
  return { node, path: window.location.pathname, audience: audience() };
}

export function nodeView(node: string): void {
  if (!once(`view:${node}`)) return;
  track("Node View", base(node));
  if (node === ESTIMATE_DETAILS && estimateTouched) estimateCompleted();
}

export function nodeExpand(node: string, kind: string): void {
  if (!once(`expand:${node}:${kind}`)) return;
  track("Node Expand", { ...base(node), kind });
}

export function nodeAction(node: string, intent: string): void {
  try {
    sessionStorage.setItem(LAST_KEY, JSON.stringify({ node, path: window.location.pathname }));
  } catch {
    // sessionStorage unavailable: the form sends no node.
  }
  if (!once(`action:${node}:${intent}`)) return;
  track("Node Action", { ...base(node), intent });
}

/** The node the visitor last acted in, as "path#node", for a form's lead record. */
export function lastNodeAction(): string | undefined {
  try {
    const v = JSON.parse(sessionStorage.getItem(LAST_KEY) ?? "null") as { node?: string; path?: string } | null;
    return v?.node ? `${v.path ?? ""}#${v.node}` : undefined;
  } catch {
    return undefined;
  }
}

/**
 * What a click means, without personal data: a link's site path (and its
 * `reason`, the only query value kept), an external link's host, or a
 * button's own label.
 */
export function intentOf(el: HTMLAnchorElement | HTMLButtonElement): string {
  if (el instanceof HTMLAnchorElement && el.href) {
    try {
      const url = new URL(el.href, window.location.href);
      if (url.origin !== window.location.origin) return `external:${url.hostname}`;
      const reason = url.searchParams.get("reason");
      return `${url.pathname}${reason ? `?reason=${reason}` : ""}${url.hash}`.slice(0, 80);
    } catch {
      return "link";
    }
  }
  const label = (el.getAttribute("aria-label") || el.textContent || "button").replace(/\s+/g, " ").trim();
  return `button:${label.slice(0, 48)}`;
}

/* ------------------------------------------------------------------ */
/* The estimate: which control moved, never a value                    */
/* ------------------------------------------------------------------ */

export const ESTIMATE_DETAILS = "how-the-estimate-works";

let estimateTouched: "firm" | "department" | null = null;

export function estimateChanged(estimate: "firm" | "department", controls: string[]): void {
  estimateTouched = estimate;
  for (const control of controls) {
    if (once(`estimate:${estimate}:${control}`)) {
      track("Estimate Changed", { estimate, control, path: window.location.pathname, audience: audience() });
    }
  }
  // Either order counts: details first (the modal opens there), then a change.
  if (seen.has(`view:${ESTIMATE_DETAILS}`)) estimateCompleted();
}

/** The visitor changed an input and then reached "How the estimate works". */
function estimateCompleted(): void {
  if (!estimateTouched || !once(`estimate-completed:${estimateTouched}`)) return;
  track("Estimate Completed", { estimate: estimateTouched, path: window.location.pathname, audience: audience() });
}

/** For tests. */
export function _resetNodesForTest(): void {
  seen.clear();
  estimateTouched = null;
}
