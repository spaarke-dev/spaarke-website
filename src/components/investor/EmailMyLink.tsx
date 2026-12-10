"use client";

import { useState } from "react";
import { investorCall } from "./client";

/** "Email me my link" (investor raise FR-29): the personal link, sent to the investor's own address. */
export function EmailMyLink() {
  const [state, setState] = useState<"idle" | "busy" | "sent">("idle");
  const [error, setError] = useState("");

  async function send() {
    setState("busy");
    setError("");
    const r = await investorCall("/api/investor/my-link", { method: "POST" });
    if (!r.ok) {
      setState("idle");
      setError(r.error);
      return;
    }
    setState("sent");
  }

  if (state === "sent") {
    return (
      <p className="text-fg-mid text-sm" role="status">
        Sent. Open the email on your other device and tap the link.
      </p>
    );
  }
  return (
    <div>
      <button
        type="button"
        onClick={send}
        disabled={state === "busy"}
        className="border-line-strong inline-flex min-h-11 items-center rounded-full border px-5 text-sm font-medium hover:border-black disabled:opacity-50"
      >
        {state === "busy" ? "Sending…" : "Email me my link"}
      </button>
      {error && (
        <p role="alert" className="mt-2 text-sm text-[#b42318]">
          {error}
        </p>
      )}
    </div>
  );
}
