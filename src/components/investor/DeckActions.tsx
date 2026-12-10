"use client";

import { useState } from "react";
import { fileUrl, trackView } from "./client";

/** View or download the deck (investor raise FR-08) through a short-lived link. */
export function DeckActions() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function open(download: boolean) {
    setBusy(true);
    setError("");
    // Open the tab inside the click, so a pop-up blocker allows it; fill it in once the link arrives.
    const tab = download ? null : window.open("", "_blank");
    const r = await fileUrl("deck", download);
    setBusy(false);
    if (!r.ok) {
      tab?.close();
      setError(r.error);
      return;
    }
    trackView("deck");
    if (tab) {
      tab.opener = null;
      tab.location.href = r.url;
    } else {
      window.location.href = r.url;
    }
  }

  return (
    <div>
      <div className="mt-5 flex flex-wrap gap-3">
        <button
          type="button"
          disabled={busy}
          onClick={() => open(false)}
          className="inline-flex min-h-12 items-center rounded-full bg-[#4060DC] px-6 text-sm font-medium text-white hover:bg-[#3F5FD9] disabled:opacity-50"
        >
          View the deck
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => open(true)}
          className="border-line-strong text-fg inline-flex min-h-12 items-center rounded-full border px-6 text-sm font-medium hover:border-black disabled:opacity-50"
        >
          Download
        </button>
      </div>
      {error && (
        <p role="alert" className="mt-3 text-sm text-[#b42318]">
          {error}
        </p>
      )}
    </div>
  );
}
