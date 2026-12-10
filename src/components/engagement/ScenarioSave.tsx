"use client";

import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import type { InvestorPreset } from "@/components/scenario/investor/InvestorLab";
import type { InvestorInputs } from "@/lib/scenario/investor";
import { headlineFigures } from "@/lib/scenario/what-if";

/**
 * The lab's Save button (Engagement Method FR-41, task 032; simplified at
 * Ralph's request, 2026-12-09). The lab saves the working scenario as you go;
 * this button keeps a version under a name, so an investor can come back to
 * it or set it beside another. One panel holds it all:
 *
 * - Save: name the scenario in the lab, or save changes into the named one it
 *   came from.
 * - Your saved scenarios (up to five, private): Open, Compare, Rename, Delete.
 * - Spaarke's cases (the approved Base and the set's presets, read-only, the
 *   same for every investor): Open, Compare.
 *
 * Names are the investor's own words and are sent only to the scenario route.
 */

type Named = { id: string; name: string; inputs: InvestorInputs | null; olderEngine: boolean; createdAt: string; updatedAt: string };
type Source = { kind: "named" | "published"; id: string; name: string; inputs: InvestorInputs };

const API = "/api/engagement/scenarios/named";
const MAX = 5;
const NAME_MAX = 60;
const FOCUS = "focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:ring-offset-2 focus-visible:outline-none";
const link = `min-h-8 rounded-full px-2.5 text-[13px] font-medium text-[#2f4bc0] hover:bg-[#eef2fd] disabled:opacity-40 ${FOCUS}`;
const quiet = `min-h-8 rounded-full px-2.5 text-[13px] font-medium text-fg-mid hover:bg-[#f1f1ee] hover:text-fg disabled:opacity-40 ${FOCUS}`;

async function readJson(res: Response): Promise<Record<string, unknown>> {
  try {
    return (await res.json()) as Record<string, unknown>;
  } catch {
    return {};
  }
}

function same(a: InvestorInputs, b: InvestorInputs): boolean {
  return (Object.keys(a) as (keyof InvestorInputs)[]).every((k) => a[k] === b[k]);
}

function day(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString(undefined, { dateStyle: "medium" });
}

export function ScenarioSave({
  value,
  baseline,
  presets,
  locked,
  onOpen,
}: {
  value: InvestorInputs;
  baseline: InvestorInputs;
  presets?: InvestorPreset[];
  /** A change from the assistant is under review: nothing is saved or opened until it is kept or discarded. */
  locked: boolean;
  onOpen: (inputs: InvestorInputs) => void;
}) {
  const [show, setShow] = useState(false);
  const [named, setNamed] = useState<Named[] | null>(null);
  const [opened, setOpened] = useState<Source | null>(null);
  const [name, setName] = useState("");
  const [renaming, setRenaming] = useState<{ id: string; name: string } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [compare, setCompare] = useState<Source | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const wrap = useRef<HTMLDivElement | null>(null);
  const button = useRef<HTMLButtonElement | null>(null);
  const nameRef = useRef<HTMLInputElement | null>(null);
  const panelId = useId();

  const published: Source[] = [
    ...(presets?.some((p) => p.id === "base") ? [] : [{ kind: "published" as const, id: "base", name: "Base", inputs: baseline }]),
    ...(presets ?? []).map((p) => ({ kind: "published" as const, id: p.id, name: p.label, inputs: { ...baseline, ...p.inputs } })),
  ];

  const load = useCallback(async () => {
    try {
      const res = await fetch(`${API}?engine=investor`, { cache: "no-store" });
      const body = await readJson(res);
      setNamed(res.ok && Array.isArray(body.scenarios) ? (body.scenarios as Named[]) : []);
      if (!res.ok) setNote(typeof body.error === "string" ? body.error : "Your scenarios could not be loaded.");
    } catch {
      setNamed([]);
      setNote("Your scenarios could not be loaded. Check your connection.");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  // Close on a click outside or Escape; focus goes back to the button.
  useEffect(() => {
    if (!show) return;
    const down = (e: PointerEvent) => {
      if (wrap.current && !wrap.current.contains(e.target as Node)) setShow(false);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setShow(false);
        button.current?.focus();
      }
    };
    document.addEventListener("pointerdown", down);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", down);
      document.removeEventListener("keydown", key);
    };
  }, [show]);

  const call = async (method: "POST" | "PATCH" | "DELETE", body: Record<string, unknown>, done: string): Promise<Record<string, unknown> | null> => {
    setBusy(true);
    setNote("");
    try {
      const res = await fetch(API, { method, headers: { "content-type": "application/json" }, body: JSON.stringify({ engine: "investor", ...body }) });
      const out = await readJson(res);
      if (!res.ok) {
        setNote(typeof out.error === "string" ? out.error : "That did not work. Please try again.");
        return null;
      }
      setNote(done);
      await load();
      return out;
    } catch {
      setNote("That did not work. Check your connection.");
      return null;
    } finally {
      setBusy(false);
    }
  };

  const saveNew = async () => {
    const n = name.replace(/\s+/g, " ").trim();
    if (!n) {
      setNote("Give it a name first.");
      nameRef.current?.focus();
      return;
    }
    const out = await call("POST", { name: n, inputs: value }, `Saved as “${n}”.`);
    const s = out?.scenario as Named | undefined;
    if (s) {
      setOpened({ kind: "named", id: s.id, name: s.name, inputs: value });
      setName("");
    }
  };

  const saveInto = async (s: Source) => {
    const out = await call("PATCH", { id: s.id, inputs: value }, `Saved your changes to “${s.name}”.`);
    if (out) setOpened({ ...s, inputs: value });
  };

  const rename = async () => {
    if (!renaming) return;
    const n = renaming.name.replace(/\s+/g, " ").trim();
    if (!n) return setNote("Give it a name first.");
    const out = await call("PATCH", { id: renaming.id, name: n }, "Renamed.");
    if (out && opened?.kind === "named" && opened.id === renaming.id) setOpened({ ...opened, name: n });
    setRenaming(null);
  };

  const remove = async (n: Named) => {
    setConfirmDelete(null);
    const out = await call("DELETE", { id: n.id }, `Deleted “${n.name}”.`);
    if (out && opened?.kind === "named" && opened.id === n.id) setOpened(null);
    if (out && compare?.kind === "named" && compare.id === n.id) setCompare(null);
  };

  const open = (s: Source) => {
    onOpen(s.inputs);
    setOpened(s);
    setCompare(null);
    setNote(`“${s.name}” is now in the lab. Your changes from here save as you go.`);
  };

  const full = (named?.length ?? 0) >= MAX;
  const changed = opened ? !same(opened.inputs, value) : false;
  const intoOpened = opened?.kind === "named" && changed ? opened : null;
  const ours = headlineFigures(value);
  const theirs = compare ? headlineFigures(compare.inputs) : null;

  const row = (s: Source, extra: ReactNode, sub?: string) => (
    <li key={`${s.kind}-${s.id}`} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2.5">
      <div className="min-w-0">
        <p className="text-[15px] font-medium [overflow-wrap:anywhere]">
          {s.name}
          {opened?.kind === s.kind && opened.id === s.id && (
            <span className="ml-2 rounded-full bg-[#eef2fd] px-2 py-0.5 text-[12px] font-medium text-[#2f4bc0]">In the lab</span>
          )}
        </p>
        {sub && <p className="text-fg-low text-[12px]">{sub}</p>}
      </div>
      <div className="-mr-2 flex flex-wrap items-center">
        <button type="button" disabled={busy || locked} onClick={() => open(s)} className={link}>
          Open
        </button>
        <button type="button" onClick={() => setCompare(compare?.kind === s.kind && compare.id === s.id ? null : s)} className={quiet} aria-pressed={compare?.kind === s.kind && compare.id === s.id}>
          Compare
        </button>
        {extra}
      </div>
    </li>
  );

  return (
    <div ref={wrap} className="relative print:hidden">
      <button
        ref={button}
        type="button"
        aria-expanded={show}
        aria-controls={panelId}
        onClick={() => setShow((v) => !v)}
        className={`inline-flex min-h-10 items-center gap-1.5 rounded-full bg-[#4060DC] px-4 text-[14px] font-medium text-white hover:bg-[#3550c4] ${FOCUS}`}
      >
        Save
        <svg aria-hidden="true" viewBox="0 0 12 12" className={`h-3 w-3 transition-transform ${show ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="M2.5 4.5L6 8l3.5-3.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {show && (
        <div
          id={panelId}
          role="dialog"
          aria-label="Save and open scenarios"
          className="border-line absolute right-0 z-30 mt-2 max-h-[min(80vh,44rem)] w-[min(30rem,calc(100vw-2rem))] overflow-y-auto rounded-2xl border bg-white p-5 shadow-[0_12px_40px_rgba(0,0,0,0.14)]"
        >
          <p className="text-fg-mid text-[14px] leading-relaxed">
            Your changes save as you go. Save a version under a name to come back to it later or set it beside another.
          </p>

          {intoOpened && (
            <button type="button" disabled={busy || locked} onClick={() => void saveInto(intoOpened)} className={`mt-4 w-full rounded-xl bg-[#4060DC] px-4 py-2.5 text-[14px] font-medium text-white hover:bg-[#3550c4] disabled:opacity-50 ${FOCUS}`}>
              Save changes to “{intoOpened.name}”
            </button>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void saveNew();
            }}
            className="mt-4 flex gap-2"
          >
            <label className="sr-only" htmlFor={`${panelId}-name`}>
              Name for this scenario
            </label>
            <input
              id={`${panelId}-name`}
              ref={nameRef}
              value={name}
              maxLength={NAME_MAX}
              disabled={full || locked}
              onChange={(e) => setName(e.target.value)}
              placeholder={full ? `You have ${MAX} saved. Delete one to save another.` : intoOpened ? "Or save as a new one, named…" : "Name it, for example Fast growth"}
              className={`border-line-strong min-h-10 min-w-0 flex-1 rounded-xl border bg-white px-3 text-[15px] disabled:bg-[#f6f6f4] ${FOCUS}`}
            />
            <button type="submit" disabled={busy || full || locked || named === null} className={`min-h-10 rounded-xl border border-black px-4 text-[14px] font-medium hover:bg-black hover:text-white disabled:opacity-40 ${FOCUS}`}>
              Save
            </button>
          </form>

          {note && (
            <p role="status" className="text-fg-mid mt-2 text-[13px]">
              {note}
            </p>
          )}

          <h3 className="mt-5 text-[13px] font-semibold tracking-[0.06em] text-fg-mid uppercase">
            Your saved scenarios <span className="font-normal normal-case tracking-normal">({named?.length ?? 0} of {MAX}, only you see them)</span>
          </h3>
          {named === null ? (
            <p className="text-fg-mid mt-2 text-[14px]">Loading…</p>
          ) : named.length === 0 ? (
            <p className="text-fg-mid mt-2 text-[14px]">None yet.</p>
          ) : (
            <ul className="divide-line divide-y">
              {named.map((n) =>
                renaming?.id === n.id ? (
                  <li key={n.id} className="py-2.5">
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        void rename();
                      }}
                      className="flex gap-2"
                    >
                      <label className="sr-only" htmlFor={`${panelId}-rename`}>
                        New name
                      </label>
                      <input
                        id={`${panelId}-rename`}
                        autoFocus
                        value={renaming.name}
                        maxLength={NAME_MAX}
                        onChange={(e) => setRenaming({ ...renaming, name: e.target.value })}
                        className={`border-line-strong min-h-9 min-w-0 flex-1 rounded-lg border px-2.5 text-[14px] ${FOCUS}`}
                      />
                      <button type="submit" disabled={busy} className={link}>
                        Rename
                      </button>
                      <button type="button" onClick={() => setRenaming(null)} className={quiet}>
                        Cancel
                      </button>
                    </form>
                  </li>
                ) : confirmDelete === n.id ? (
                  <li key={n.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                    <span className="text-[14px]">Delete “{n.name}”?</span>
                    <span className="flex gap-1">
                      <button type="button" disabled={busy} onClick={() => void remove(n)} className={`min-h-8 rounded-full bg-[#8b2525] px-3 text-[13px] font-medium text-white ${FOCUS}`}>
                        Delete
                      </button>
                      <button type="button" onClick={() => setConfirmDelete(null)} className={quiet}>
                        Keep it
                      </button>
                    </span>
                  </li>
                ) : n.inputs ? (
                  row(
                    { kind: "named", id: n.id, name: n.name, inputs: n.inputs },
                    <>
                      <button type="button" disabled={busy} onClick={() => setRenaming({ id: n.id, name: n.name })} className={quiet}>
                        Rename
                      </button>
                      <button type="button" onClick={() => setConfirmDelete(n.id)} className={quiet} aria-label={`Delete ${n.name}`}>
                        Delete
                      </button>
                    </>,
                    `Saved ${day(n.updatedAt)}${n.olderEngine ? ", under an earlier version of the model" : ""}`,
                  )
                ) : (
                  <li key={n.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                    <div className="min-w-0">
                      <p className="text-[15px] font-medium [overflow-wrap:anywhere]">{n.name}</p>
                      <p className="text-fg-low text-[12px]">No longer opens with today&rsquo;s model</p>
                    </div>
                    <button type="button" onClick={() => setConfirmDelete(n.id)} className={quiet}>
                      Delete
                    </button>
                  </li>
                ),
              )}
            </ul>
          )}

          <h3 className="mt-5 text-[13px] font-semibold tracking-[0.06em] text-fg-mid uppercase">Spaarke&rsquo;s cases</h3>
          <ul className="divide-line divide-y">{published.map((c) => row(c, null))}</ul>
          <p className="text-fg-low mt-1 text-[12px] leading-relaxed">The same for every investor, and illustrative, not a forecast. Open one, change it, and save it under your own name.</p>

          {compare && (
            <div className="border-line mt-4 overflow-hidden rounded-xl border">
              <div className="border-line flex items-center justify-between gap-2 border-b bg-[#f6f6f4] px-3 py-2">
                <h3 className="text-[14px] font-semibold">In the lab vs. {compare.name}</h3>
                <button type="button" onClick={() => setCompare(null)} className={quiet}>
                  Close
                </button>
              </div>
              {ours && theirs ? (
                <table className="w-full border-collapse text-left text-[13px]">
                  <caption className="sr-only">Headline figures: the scenario in the lab and {compare.name}</caption>
                  <thead className="text-fg-mid text-[12px]">
                    <tr>
                      <th scope="col" className="px-3 py-1.5 font-medium">
                        Figure
                      </th>
                      <th scope="col" className="px-3 py-1.5 text-right font-medium">
                        In the lab
                      </th>
                      <th scope="col" className="px-3 py-1.5 text-right font-medium">
                        {compare.name}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {ours.map((f, i) => (
                      <tr key={f.key} className="border-line border-t">
                        <th scope="row" className="px-3 py-1.5 font-normal">
                          {f.label}
                        </th>
                        <td className="px-3 py-1.5 text-right font-medium whitespace-nowrap tabular-nums">{f.value}</td>
                        <td className={`px-3 py-1.5 text-right whitespace-nowrap tabular-nums ${theirs[i].value !== f.value ? "font-medium text-[#2f4bc0]" : "text-fg-mid"}`}>{theirs[i].value}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <p className="text-fg-mid px-3 py-2 text-[13px]">One of these scenarios has values that conflict, so its figures cannot be shown. Open it in the lab to see why.</p>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
