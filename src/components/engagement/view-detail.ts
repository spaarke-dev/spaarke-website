"use client";

import { useSyncExternalStore } from "react";

/**
 * Where the participant is inside a view (Engagement Method FR-28): the deck
 * slide on Thesis, the model view in the Scenario Lab. The deck viewer and
 * the lab publish it; the assistant, which lives in the layout and keeps its
 * conversation across views, reads it when a question is asked. It holds a
 * slide number, a view id, the lab's report and exhibit, and the scenario
 * bar's option ids (BP-03 task 034), never assumptions or results.
 */

export type LabSelectionDetail = { profile?: string; scenario?: string; investment?: string };

export type ViewDetail = { slide?: number; labView?: string; report?: string; exhibit?: string; selection?: LabSelectionDetail };

const sameSelection = (a?: LabSelectionDetail, b?: LabSelectionDetail) =>
  a?.profile === b?.profile && a?.scenario === b?.scenario && a?.investment === b?.investment;

let detail: ViewDetail = {};
const listeners = new Set<() => void>();

export function setViewDetail(next: ViewDetail): void {
  if (
    next.slide === detail.slide &&
    next.labView === detail.labView &&
    next.report === detail.report &&
    next.exhibit === detail.exhibit &&
    sameSelection(next.selection, detail.selection)
  )
    return;
  detail = { ...next };
  for (const l of listeners) l();
}

/** Called by a view when it unmounts, so a slide is not sent from the lab. */
export function clearViewDetail(): void {
  setViewDetail({});
}

function subscribe(l: () => void): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}

const EMPTY: ViewDetail = {};

export function useViewDetail(): ViewDetail {
  return useSyncExternalStore(subscribe, () => detail, () => EMPTY);
}
