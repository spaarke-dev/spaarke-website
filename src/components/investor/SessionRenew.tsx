"use client";

import { useEffect } from "react";

/** Renew the 90-day session once per page load and log the day's visit (investor raise FR-02). */
export function SessionRenew() {
  useEffect(() => {
    void fetch("/api/investor/session", { method: "POST" }).catch(() => undefined);
  }, []);
  return null;
}
