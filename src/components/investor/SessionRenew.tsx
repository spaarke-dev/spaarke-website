"use client";

import { useEffect } from "react";

/** Renew the 90-day session once per page load (investor raise FR-02). VisitTracker logs the visit. */
export function SessionRenew() {
  useEffect(() => {
    void fetch("/api/investor/session", { method: "POST" }).catch(() => undefined);
  }, []);
  return null;
}
