"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { ensureAttribution, recordPageView, recordRoute } from "@/lib/attribution";
import { detectAiSource } from "@/content/analytics/ai-sources";
import { track } from "@/lib/analytics";

export function AttributionBootstrap() {
  const pathname = usePathname();

  useEffect(() => {
    const attr = ensureAttribution(detectAiSource);
    recordPageView();
    if (attr.ai_source) {
      track("AI Source Visit", { ai_source: attr.ai_source });
    }
  }, []);

  // Every route change, client-side ones included, so a form can say which
  // site page the visitor came from (see previousRoute).
  useEffect(() => {
    recordRoute(window.location.pathname + window.location.search);
  }, [pathname]);

  return null;
}
