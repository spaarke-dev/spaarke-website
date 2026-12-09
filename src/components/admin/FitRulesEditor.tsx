"use client";

import { useState } from "react";
import { BUTTON, QUIET, useAdminRequest } from "@/components/admin/useAdminRequest";

/**
 * The fit score rules as JSON (Engagement Method FR-24). The text is checked
 * in the browser for JSON and on the server against the rules' shape, so an
 * invalid set is never stored; the error names the field. Saving keeps a
 * dated copy of the set saved.
 */
export function FitRulesEditor({ slug, initial, defaults }: { slug: string; initial: string; defaults: string }) {
  const { send, busy, error } = useAdminRequest();
  const [text, setText] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [done, setDone] = useState(false);
  let parseError = "";
  try {
    JSON.parse(text);
  } catch (err) {
    parseError = `Not valid JSON: ${(err as Error).message}`;
  }

  async function save() {
    setDone(false);
    const r = await send<{ rules?: unknown }>(`/api/admin/campaigns/${slug}/fit-rules`, "PUT", { rules: JSON.parse(text) });
    if (!r) return;
    const next = JSON.stringify(r.rules, null, 2);
    setText(next);
    setSaved(next);
    setDone(true);
  }

  return (
    <div className="space-y-3">
      <label htmlFor="fit-rules" className="block text-sm font-medium">
        Rules (JSON)
      </label>
      <textarea
        id="fit-rules"
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setDone(false);
        }}
        rows={28}
        spellCheck={false}
        className="w-full rounded-md border border-line-strong bg-surface p-2 font-mono text-xs text-fg focus:outline-none focus-visible:ring-2 focus-visible:ring-spaarke-blue"
        aria-describedby="fit-rules-state"
      />
      <div className="flex flex-wrap items-center gap-4">
        <button type="button" className={BUTTON} disabled={busy || Boolean(parseError) || text === saved} onClick={() => void save()}>
          Save rules
        </button>
        <button type="button" className={QUIET} disabled={busy} onClick={() => setText(defaults)}>
          Load the drafted defaults
        </button>
        <p id="fit-rules-state" aria-live="polite" className="text-sm text-fg-mid">
          {busy ? "Saving…" : done ? "Saved. Scores use these rules from the next page load." : text !== saved ? "Not saved" : ""}
        </p>
      </div>
      {parseError || error ? (
        <p role="alert" className="text-sm text-[#b42318]">
          {parseError || error}
        </p>
      ) : null}
    </div>
  );
}
