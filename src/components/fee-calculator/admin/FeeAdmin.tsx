"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { BUTTON, QUIET } from "@/components/admin/useAdminRequest";
import type { FeeAdminState } from "@/lib/fee-calculator/api";
import { problem } from "@/lib/fee-calculator/compare";
import { checkDraft, publishErrors, type FeeDoc } from "@/lib/fee-calculator/fees";
import { ComplexityTab, InHouseTab } from "./OtherTabs";
import { ProvidersTab } from "./ProvidersTab";
import { HistoryTab, ReviewTab } from "./PublishTabs";
import { TypesTab } from "./TypesTab";

const API = "/api/admin/fee-calculator";
const TABS = [
  ["types", "Matter types"],
  ["providers", "Providers"],
  ["in-house", "In-house"],
  ["complexity", "Complexity"],
  ["review", "Review and publish"],
  ["history", "History"],
] as const;
type Tab = (typeof TABS)[number][0];
type Notice = { kind: "ok" | "error"; text: string; more?: string[] } | null;

/** Edit the draft, see what it does, and publish it. The server checks everything again. */
export function FeeAdmin({ initial }: { initial: FeeAdminState }) {
  const [state, setState] = useState(initial);
  const [doc, setDoc] = useState<FeeDoc>(initial.draft?.doc ?? initial.live);
  const [tab, setTab] = useState<Tab>("types");
  /** Changes when the whole document is replaced, so the fields start again. */
  const [round, setRound] = useState(0);
  const [busy, setBusy] = useState(false);
  /** While a publish, restore or discard is about to replace the document, so nothing typed meanwhile is lost. */
  const [locked, setLocked] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const panel = useRef<HTMLDivElement>(null);
  const alertBox = useRef<HTMLDivElement>(null);
  const file = useRef<HTMLInputElement>(null);

  const { environment, live, draft, etag, published, versions } = state;
  const saved = draft?.doc ?? live;
  const dirty = useMemo(() => JSON.stringify(doc) !== JSON.stringify(saved), [doc, saved]);
  const problems = useMemo(() => publishErrors(doc, live).map((e) => problem(e, doc.config)), [doc, live]);
  const place = environment.live ? "the live site" : "this test site";

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  // The buttons at the foot of a long tab would otherwise report out of sight.
  useEffect(() => {
    if (notice) alertBox.current?.scrollIntoView({ block: "center" });
  }, [notice]);

  const replace = (next: FeeDoc) => {
    setDoc(next);
    setRound((n) => n + 1);
  };
  const edit = (next: FeeDoc) => {
    setDoc(next);
    setNotice(null);
  };

  /** Null after a failure, which is shown. */
  async function call<T>(path: string, method: string, body?: unknown): Promise<T | null> {
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch(`${API}${path}`, { method, headers: body === undefined ? undefined : { "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
      const data = (await res.json().catch(() => ({}))) as T & { error?: string; errors?: string[] };
      if (res.ok) return data;
      setNotice({ kind: "error", text: data.error ?? `The request failed (${res.status})`, more: data.errors?.map((e) => problem(e, doc.config).text) });
    } catch {
      setNotice({ kind: "error", text: "The request did not reach the server. Your changes are still on this page." });
    } finally {
      setBusy(false);
    }
    return null;
  }

  const whileLocked = async (work: () => Promise<void>) => {
    setLocked(true);
    try {
      await work();
    } finally {
      setLocked(false);
    }
  };

  /** A field showing an error keeps its last good value, so saving then would drop what was typed. */
  const fieldsOk = () => {
    const bad = panel.current?.querySelector<HTMLElement>("[aria-invalid=true]");
    if (!bad) return true;
    bad.closest("details")?.setAttribute("open", "");
    bad.focus();
    setNotice({ kind: "error", text: "Fix the highlighted field first." });
    return false;
  };

  const save = async (): Promise<string | null> => {
    const next = await call<Pick<FeeAdminState, "draft" | "etag">>("", "PUT", { doc, etag });
    if (!next?.draft) return null;
    setState((s) => ({ ...s, ...next }));
    // The server's copy, unless something was typed while it saved.
    setDoc((now) => (now === doc ? next.draft!.doc : now));
    return next.etag;
  };

  const publish = async (note: string) => {
    const tag = dirty || !draft ? await save() : etag;
    if (!tag) return;
    const version = await call<{ version: number }>("/publish", "POST", { etag: tag, note });
    if (!version) return;
    const fresh = await call<FeeAdminState>("", "GET");
    if (fresh) {
      setState(fresh);
      replace(fresh.draft?.doc ?? fresh.live);
    }
    setTab("history");
    setNotice({ kind: "ok", text: `Version ${version.version} is published to ${place}. Visitors see it within about a minute.` });
  };

  const restore = async (version: number) => {
    const next = await call<Pick<FeeAdminState, "draft" | "etag">>(`/versions/${version}`, "POST", { etag });
    if (!next?.draft) return;
    setState((s) => ({ ...s, ...next }));
    replace(next.draft.doc);
    setTab("review");
    setNotice({ kind: "ok", text: `Version ${version} is in the draft. Check how fees move, then publish it.` });
  };

  const discard = async () => {
    if (!window.confirm("Discard the draft and go back to the published fees?")) return;
    if (draft) {
      const next = await call<Pick<FeeAdminState, "draft" | "etag">>("", "DELETE", { etag });
      if (!next) return;
      setState((s) => ({ ...s, ...next }));
    }
    replace(live);
    setNotice({ kind: "ok", text: "The draft was discarded." });
  };

  const download = (what: FeeDoc, name: string) => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(what, null, 1)], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `${name}.json`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const importFile = async (f: File) => {
    let raw: unknown;
    try {
      raw = JSON.parse(await f.text());
    } catch {
      return setNotice({ kind: "error", text: "That file is not valid JSON, so nothing was imported." });
    }
    const check = checkDraft(raw);
    if (!check.ok) return setNotice({ kind: "error", text: "That file is not a fee configuration, so nothing was imported.", more: check.errors.slice(0, 10) });
    if (dirty && !window.confirm("Replace your unsaved changes with the file?")) return;
    replace(check.value);
    setNotice({ kind: "ok", text: "Imported. Nothing is saved yet: check it, then save or publish." });
  };

  const tabProps = { doc, live, edit, problems };
  return (
    <article className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Fee calculator</h1>
          <p className="text-fg-mid mt-1 text-sm" suppressHydrationWarning>
            {published ? `Version ${published.version} is published, ${new Date(published.at).toLocaleDateString("en-US", { dateStyle: "medium" })}.` : "Nothing published yet. The calculator uses the figures it was built with."}{" "}
            <a href="/tools/legal-fee-calculator" target="_blank" rel="noreferrer" className="underline">
              Open the calculator
            </a>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={QUIET} onClick={() => download(doc, "fee-configuration")}>
            Export
          </button>
          <button type="button" className={QUIET} disabled={busy} onClick={() => file.current?.click()}>
            Import
          </button>
          <input
            ref={file}
            type="file"
            accept="application/json,.json"
            aria-label="Import a fee configuration"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (f) void importFile(f);
            }}
          />
          <button type="button" className={QUIET} disabled={busy || (!draft && !dirty)} onClick={() => whileLocked(discard)}>
            Discard draft
          </button>
          <button
            type="button"
            className={BUTTON}
            disabled={busy || !dirty}
            onClick={async () => {
              if (fieldsOk() && (await save())) setNotice({ kind: "ok", text: "Draft saved. Visitors still see the published fees." });
            }}
          >
            {busy ? "Working…" : "Save draft"}
          </button>
        </div>
      </div>

      {environment.live ? null : (
        <p className="border-warning/60 rounded-lg border px-4 py-3 text-sm">
          <strong>Test site ({environment.name}).</strong> Drafts and publishing here change only this test site. To carry fees to the live site, export them here and import them there.
        </p>
      )}
      <p role="status" className="text-fg-mid text-sm">
        {dirty ? "You have unsaved changes." : draft ? "The draft is saved and not published." : "No changes from the published fees."}
      </p>
      <div ref={alertBox} role="alert">
        {notice ? (
          <div className={`rounded-lg border px-4 py-3 text-sm ${notice.kind === "error" ? "border-fee-alert text-fee-alert" : "border-cta-blue"}`}>
            <p>{notice.text}</p>
            {notice.more?.length ? (
              <ul className="mt-1 list-disc pl-5">
                {notice.more.map((m, i) => (
                  <li key={i}>{m}</li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}
      </div>

      <nav aria-label="Fee calculator sections" inert={locked} className="border-line-strong flex flex-wrap gap-x-1 border-b">
        {TABS.map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-current={tab === id ? "page" : undefined}
            onClick={() => tab !== id && fieldsOk() && setTab(id)}
            className={`focus-visible:ring-cta-blue -mb-px min-h-11 border-b-2 px-3 text-sm focus-visible:outline-none focus-visible:ring-2 ${tab === id ? "border-cta-blue font-semibold" : "text-fg-mid hover:text-fg border-transparent"}`}
          >
            {label}
            {id === "review" && problems.length ? ` (${problems.length} to fix)` : ""}
          </button>
        ))}
      </nav>

      <div ref={panel} inert={locked} key={`${tab}-${round}`}>
        {tab === "types" ? <TypesTab {...tabProps} /> : null}
        {tab === "providers" ? <ProvidersTab {...tabProps} /> : null}
        {tab === "in-house" ? <InHouseTab {...tabProps} /> : null}
        {tab === "complexity" ? <ComplexityTab {...tabProps} /> : null}
        {tab === "review" ? <ReviewTab {...tabProps} busy={busy} place={place} onPublish={(note) => whileLocked(() => publish(note))} /> : null}
        {tab === "history" ? <HistoryTab versions={versions} busy={busy} onRestore={(v) => whileLocked(() => restore(v))} onExport={download} load={async (v) => (await call<{ doc: FeeDoc }>(`/versions/${v}`, "GET"))?.doc ?? null} /> : null}
      </div>
    </article>
  );
}
