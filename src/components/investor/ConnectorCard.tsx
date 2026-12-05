"use client";

import { useState } from "react";
import { ConnectorSteps } from "@/components/McpConnectorCard";

/**
 * The personal connector address on the investor page (investor raise FR-21),
 * with a copy button and the same setup steps as the public /ask page. The
 * address carries the member's key, so the card says to keep it to themselves.
 */
export function ConnectorCard({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      // Clipboard unavailable: the address is on screen and selectable.
    }
  };

  return (
    <div className="border-line mt-4 rounded-2xl border bg-white p-6">
      <h3 className="text-[17px] font-semibold">Add Spaarke to your assistant</h3>
      <p className="text-fg-mid mt-2 text-[15px] leading-relaxed">
        Add this address as a connector in Claude or ChatGPT, and your assistant can read this material, and
        Spaarke&rsquo;s published articles, whenever you ask about Spaarke. It is personal to you, so please keep it to
        yourself.
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <code className="border-line text-fg max-w-full rounded-md border bg-[#f6f6f4] px-3 py-2 font-mono text-[13px] break-all select-all">
          {url}
        </code>
        <button
          type="button"
          onClick={() => void copy()}
          className="border-line-strong inline-flex min-h-11 items-center rounded-full border px-5 text-sm font-medium hover:border-black"
        >
          {copied ? "Copied" : "Copy address"}
        </button>
        <span className="sr-only" aria-live="polite">
          {copied ? "Connector address copied" : ""}
        </span>
      </div>
      <ConnectorSteps name="Spaarke investor" className="mt-6" />
    </div>
  );
}
