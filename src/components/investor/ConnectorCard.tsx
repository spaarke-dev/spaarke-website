"use client";

import { useState } from "react";
import { ConnectorSteps } from "@/components/McpConnectorCard";
import { investorCall } from "@/components/investor/client";

/**
 * The personal connector address on the investor page (investor raise FR-21),
 * with a copy button and the same setup steps as the public /ask page. The
 * address has its own key, separate from the personal link (Engagement Method
 * FR-07): the investor can turn it off, or get a new address, here. `url` is
 * null when they turned it off.
 */
export function ConnectorCard({ url: initial }: { url: string | null }) {
  const [url, setUrl] = useState(initial);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const copy = async () => {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      // Clipboard unavailable: the address is on screen and selectable.
    }
  };

  const change = async (action: "off" | "new") => {
    if (action === "off" && !window.confirm("Turn off this connector address? Your assistant stops reading the material until you get a new address.")) return;
    setBusy(true);
    setMessage("");
    const r = await investorCall<{ url: string | null }>("/api/investor/connector", { body: { action } });
    setBusy(false);
    if (!r.ok) {
      setMessage(r.error);
      return;
    }
    setUrl(r.url);
    setMessage(r.url ? "New address ready. The old one no longer works." : "The connector is off. Your personal link still works.");
  };

  const quiet =
    "border-line-strong inline-flex min-h-11 items-center rounded-full border px-5 text-sm font-medium hover:border-black disabled:opacity-50";

  return (
    <div className="border-line mt-4 rounded-2xl border bg-white p-6">
      <h3 className="text-[17px] font-semibold">Add Spaarke to your assistant</h3>
      <p className="text-fg-mid mt-2 text-[15px] leading-relaxed">
        Add this address as a connector in Claude or ChatGPT, and your assistant can read this material, and
        Spaarke&rsquo;s published articles, whenever you ask about Spaarke. It is personal to you, so please keep it to
        yourself. You can turn it off or get a new address at any time.
      </p>
      {url ? (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <code className="border-line text-fg max-w-full rounded-md border bg-[#f6f6f4] px-3 py-2 font-mono text-[13px] break-all select-all">
            {url}
          </code>
          <button type="button" onClick={() => void copy()} className={quiet}>
            {copied ? "Copied" : "Copy address"}
          </button>
          <span className="sr-only" aria-live="polite">
            {copied ? "Connector address copied" : ""}
          </span>
        </div>
      ) : (
        <p className="text-fg-mid mt-4 text-[15px]">The connector is off.</p>
      )}
      <div className="mt-3 flex flex-wrap gap-3">
        <button type="button" disabled={busy} onClick={() => void change("new")} className={quiet}>
          {url ? "Get a new address" : "Turn on with a new address"}
        </button>
        {url ? (
          <button type="button" disabled={busy} onClick={() => void change("off")} className={quiet}>
            Turn off
          </button>
        ) : null}
      </div>
      <p className="text-fg-mid mt-2 text-sm" role="status" aria-live="polite">
        {message}
      </p>
      {url ? <ConnectorSteps name="Spaarke investor" className="mt-6" /> : null}
    </div>
  );
}
