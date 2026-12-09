"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { pill, pillAccent, pillOff } from "@/components/scenario/chrome";
import type { InvestorPreset } from "@/components/scenario/investor/InvestorLab";
import type { InvestorInputs } from "@/lib/scenario/investor";
import { headlineFigures } from "@/lib/scenario/what-if";

/**
 * Named and published scenarios in the investor's Scenario Lab (Engagement
 * Method FR-41, task 032). The lab always edits the working copy:
 *
 * - Your scenarios: up to five the investor names and keeps, private to them.
 *   Open loads one into the lab; Save changes writes the lab back into it.
 * - Published by Spaarke: the approved Base and the set's presets, the same
 *   for every investor in the program, read-only; Save a copy makes one theirs.
 * - Compare: the lab's scenario beside one other, on the headline figures.
 *
 * Names are the investor's own words and are sent only to the scenario route.
 */

type Named = { id: string; name: string; inputs: InvestorInputs | null; olderEngine: boolean; createdAt: string; updatedAt: string };
type Source = { kind: "named" | "published"; id: string; name: string; inputs: InvestorInputs };
type Form = { mode: "save" | "rename"; id?: string; name: string };

const API = "/api/engagement/scenarios/named";
const MAX = 5;
const NAME_MAX = 60;
const small = "min-h-9 rounded-full px-3 text-[13px] font-medium focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:ring-offset-2 focus-visible:outline-none disabled:opacity-50";
const quiet = `${small} text-fg-mid hover:bg-[#f1f1ee] hover:text-fg`;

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

export function ScenarioShelf({
  value,
  baseline,
  presets,
  locked,
  onOpen,
  onShare,
}: {
  value: InvestorInputs;
  baseline: InvestorInputs;
  presets?: InvestorPreset[];
  /** A change from the assistant is under review: nothing is saved or opened until it is kept or discarded. */
  locked: boolean;
  onOpen: (inputs: InvestorInputs) => void;
  onShare: (name: string, inputs: InvestorInputs) => void;
}) {
  const [named, setNamed] = useState<Named[] | null>(null);
  const [opened, setOpened] = useState<Source | null>(null);
  const [form, setForm] = useState<Form | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [compare, setCompare] = useState<Source | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const compareRef = useRef<HTMLDivElement | null>(null);
  const nameRef = useRef<HTMLInputElement | null>(null);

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

  useEffect(() => {
    if (form) nameRef.current?.focus();
  }, [form]);

  useEffect(() => {
    if (compare) compareRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [compare]);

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

  const submitForm = async () => {
    if (!form) return;
    const name = form.name.replace(/\s+/g, " ").trim();
    if (!name) return setNote("Give the scenario a name.");
    if (form.mode === "save") {
      const out = await call("POST", { name, inputs: value }, `Saved as “${name}”.`);
      const s = out?.scenario as Named | undefined;
      if (s) setOpened({ kind: "named", id: s.id, name: s.name, inputs: value });
    } else if (form.id) {
      const out = await call("PATCH", { id: form.id, name }, "Renamed.");
      if (out && opened?.kind === "named" && opened.id === form.id) setOpened({ ...opened, name });
    }
    setForm(null);
  };

  const saveInto = async (s: Source) => {
    const out = await call("PATCH", { id: s.id, inputs: value }, `Saved to “${s.name}”.`);
    if (out) setOpened({ ...s, inputs: value });
  };

  const saveCopy = (name: string, inputs: InvestorInputs) => {
    const n = name.slice(0, NAME_MAX);
    void call("POST", { name: n, inputs }, `Saved “${n}” to your scenarios.`);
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
    setNote(`Opened “${s.name}” in the lab.`);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const full = (named?.length ?? 0) >= MAX;
  const changed = opened ? !same(opened.inputs, value) : false;

  const ours = headlineFigures(value);
  const theirs = compare ? headlineFigures(compare.inputs) : null;

  return (
    <section aria-labelledby="scenarios-h" className="border-line grid gap-5 border-t pt-6 print:hidden">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 id="scenarios-h" className="text-lg font-semibold tracking-tight">
            Scenarios
          </h2>
          {/* What the shelf is for, in one line (Ralph asked, 2026-12-09). */}
          <p className="text-fg-mid mt-1 max-w-2xl text-[15px] leading-relaxed">
            Save your own sets of assumptions under a name, come back to them later, and compare them with the cases Spaarke publishes.
          </p>
          <p className="text-fg-mid mt-1 text-[15px]">
            {opened ? (
              <>
                In the lab: <span className="text-fg font-medium">{opened.name}</span>
                {opened.kind === "published" ? " (published by Spaarke)" : ""}
                {changed ? ", with your changes" : ""}
              </>
            ) : (
              "In the lab: your working scenario, saved as you go."
            )}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {opened?.kind === "named" && changed && (
            <button type="button" disabled={busy || locked} onClick={() => void saveInto(opened)} className={`${pill} ${pillAccent}`}>
              Save changes to “{opened.name}”
            </button>
          )}
          <button
            type="button"
            disabled={busy || locked || full || named === null}
            title={full ? `You can keep ${MAX} named scenarios. Delete one to save another.` : undefined}
            onClick={() => setForm({ mode: "save", name: "" })}
            className={`${pill} ${opened?.kind === "named" && changed ? pillOff : pillAccent}`}
          >
            Save as new scenario
          </button>
        </div>
      </div>

      {form && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submitForm();
          }}
          className="border-line flex flex-wrap items-end gap-3 rounded-2xl border bg-[#f6f6f4] p-4"
        >
          <label className="grid min-w-0 flex-1 gap-1 text-[13px] font-medium">
            {form.mode === "save" ? "Name this scenario" : "New name"}
            <input
              ref={nameRef}
              value={form.name}
              maxLength={NAME_MAX}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              onKeyDown={(e) => {
                if (e.key === "Escape") setForm(null);
              }}
              placeholder="For example, Our base or Fast growth"
              className="border-line-strong min-h-10 w-full rounded-xl border bg-white px-3 text-[15px] font-normal focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:outline-none"
            />
          </label>
          <div className="flex gap-2">
            <button type="submit" disabled={busy} className={`${pill} ${pillAccent}`}>
              {form.mode === "save" ? "Save" : "Rename"}
            </button>
            <button type="button" onClick={() => setForm(null)} className={`${pill} ${pillOff}`}>
              Cancel
            </button>
          </div>
        </form>
      )}

      {note && (
        <p role="status" className="text-fg-mid text-[14px]">
          {note}
        </p>
      )}

      {compare && (
        <div ref={compareRef} className="border-line overflow-hidden rounded-2xl border bg-white">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-[#f6f6f4] px-4 py-3">
            <h3 className="text-[15px] font-semibold">Compare</h3>
            <button type="button" onClick={() => setCompare(null)} className={quiet}>
              Close
            </button>
          </div>
          {ours && theirs ? (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-[14px]">
                <caption className="sr-only">Headline figures: the scenario in the lab and {compare.name}</caption>
                <thead className="text-fg-mid text-[12px]">
                  <tr>
                    <th scope="col" className="px-4 py-2 font-medium">
                      Figure
                    </th>
                    <th scope="col" className="px-4 py-2 text-right font-medium">
                      In the lab
                    </th>
                    <th scope="col" className="px-4 py-2 text-right font-medium">
                      {compare.name}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {ours.map((f, i) => (
                    <tr key={f.key} className="border-line border-t">
                      <th scope="row" className="px-4 py-2 font-normal">
                        {f.label}
                      </th>
                      <td className="px-4 py-2 text-right font-medium whitespace-nowrap tabular-nums">{f.value}</td>
                      <td className={`px-4 py-2 text-right whitespace-nowrap tabular-nums ${theirs[i].value !== f.value ? "font-medium text-[#2f4bc0]" : "text-fg-mid"}`}>{theirs[i].value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-fg-mid px-4 py-3 text-[14px]">One of these scenarios has values that conflict, so its figures cannot be shown. Open it in the lab to see why.</p>
          )}
          <p className="text-fg-low border-line border-t px-4 py-2 text-[12px]">Illustrative figures from the Spaarke model, not a forecast or commitment.</p>
        </div>
      )}

      <div>
        <h3 className="text-[15px] font-semibold">
          Your scenarios <span className="text-fg-mid font-normal">({named?.length ?? 0} of {MAX})</span>
        </h3>
        {named === null ? (
          <p className="text-fg-mid mt-2 text-[15px]">Loading…</p>
        ) : named.length === 0 ? (
          <p className="text-fg-mid mt-2 max-w-2xl text-[15px] leading-relaxed">
            None yet. Save the lab&rsquo;s scenario under a name to keep it and come back to it on any device. Only you see these unless you share one.
          </p>
        ) : (
          <ul className="mt-3 grid gap-2">
            {named.map((n) => (
              <li key={n.id} className="border-line grid gap-2 rounded-xl border bg-white px-4 py-3 sm:flex sm:flex-wrap sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="text-[15px] font-medium [overflow-wrap:anywhere]">
                    {n.name}
                    {opened?.kind === "named" && opened.id === n.id && <span className="ml-2 rounded-full bg-[#eef2fd] px-2 py-0.5 text-[12px] font-medium text-[#2f4bc0]">In the lab</span>}
                  </p>
                  <p className="text-fg-low text-[13px]">
                    Saved {day(n.updatedAt)}
                    {n.olderEngine ? ", under an earlier version of the model" : ""}
                  </p>
                </div>
                {confirmDelete === n.id ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[14px]">Delete “{n.name}”?</span>
                    <button type="button" disabled={busy} onClick={() => void remove(n)} className={`${small} bg-[#8b2525] text-white`}>
                      Delete
                    </button>
                    <button type="button" onClick={() => setConfirmDelete(null)} className={quiet}>
                      Keep it
                    </button>
                  </div>
                ) : n.inputs ? (
                  <div className="-ml-3 flex flex-wrap items-center gap-1 sm:ml-0">
                    <button type="button" disabled={busy || locked} onClick={() => open({ kind: "named", id: n.id, name: n.name, inputs: n.inputs! })} className={`${small} border border-line-strong bg-white hover:border-black`}>
                      Open
                    </button>
                    <button type="button" onClick={() => setCompare({ kind: "named", id: n.id, name: n.name, inputs: n.inputs! })} className={quiet}>
                      Compare
                    </button>
                    <button type="button" disabled={busy} onClick={() => setForm({ mode: "rename", id: n.id, name: n.name })} className={quiet}>
                      Rename
                    </button>
                    <button type="button" disabled={busy || full} onClick={() => saveCopy(`${n.name} (copy)`, n.inputs!)} className={quiet}>
                      Duplicate
                    </button>
                    <button type="button" onClick={() => onShare(n.name, n.inputs!)} className={quiet}>
                      Share
                    </button>
                    <button type="button" onClick={() => setConfirmDelete(n.id)} className={quiet} aria-label={`Delete ${n.name}`}>
                      Delete
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <span className="text-fg-low text-[13px]">No longer opens with today&rsquo;s model</span>
                    <button type="button" onClick={() => setConfirmDelete(n.id)} className={quiet}>
                      Delete
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div>
        <h3 className="text-[15px] font-semibold">Published by Spaarke</h3>
        <p className="text-fg-mid mt-1 max-w-2xl text-[14px] leading-relaxed">
          Cases from the approved assumptions, the same for every investor. They are illustrative, not a forecast or commitment, and they do not change when you edit the lab.
        </p>
        <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {published.map((c) => (
            <li key={c.id} className="border-line flex flex-col justify-between gap-3 rounded-xl border bg-white px-4 py-3">
              <div>
                <p className="text-[15px] font-medium">
                  {c.name}
                  {opened?.kind === "published" && opened.id === c.id && <span className="ml-2 rounded-full bg-[#eef2fd] px-2 py-0.5 text-[12px] font-medium text-[#2f4bc0]">In the lab</span>}
                </p>
                <p className="text-fg-low text-[12px] font-medium tracking-wide uppercase">Published by Spaarke</p>
              </div>
              <div className="-ml-3 flex flex-wrap gap-1">
                <button type="button" disabled={busy || locked} onClick={() => open(c)} className={`${small} ml-3 border border-line-strong bg-white hover:border-black`}>
                  Open
                </button>
                <button type="button" onClick={() => setCompare(c)} className={quiet}>
                  Compare
                </button>
                <button type="button" disabled={busy || full} title={full ? `You can keep ${MAX} named scenarios.` : undefined} onClick={() => saveCopy(c.name, c.inputs)} className={quiet}>
                  Save a copy
                </button>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
