"use client";

import { useSyncExternalStore } from "react";

/**
 * Where the participant is inside a view (Engagement Method FR-28): the deck
 * slide on Thesis, the model view in the Scenario Lab. The deck viewer and
 * the lab publish it; the assistant, which lives in the layout and keeps its
 * conversation across views, reads it when a question is asked. It holds a
 * slide number or a view id only, never assumptions or results.
 */

export type ViewDetail = { slide?: number; labView?: string };

let detail: ViewDetail = {};
const listeners = new Set<() => void>();

export function setViewDetail(next: ViewDetail): void {
  if (next.slide === detail.slide && next.labView === detail.labView) return;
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
