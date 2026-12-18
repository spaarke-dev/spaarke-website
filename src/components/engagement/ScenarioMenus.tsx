"use client";

import { useCallback, useEffect, useId, useRef, useState, type ReactNode, type RefObject } from "react";
import { LAB_ACTION, LAB_ACTION_OFF, LAB_ACTION_PRIMARY } from "@/components/scenario/investor/InvestorLab";
/** Assumptions by key: both editions (investor-v4, investor-v5) read and write by key. */
type InvestorInputs = Record<string, number>;
type InvestorPreset = { id: string; label: string; inputs: InvestorInputs };

/**
 * The lab's Presets and Save buttons (Engagement Method FR-41, task 032; as
 * Ralph laid them out, 2026-12-09). The lab saves the working scenario as you
 * go; these keep and reopen versions of it.
 *
 * - Presets: Spaarke's approved cases (Standard, then the assumption set's
 *   presets, the same for every investor), then the investor's own saved
 *   scenarios, each with a pencil to rename it and a bin to delete it.
 *   Choosing one puts it in the lab.
 * - Save: a name and a Save button. A new name adds a scenario (up to five,
 *   private to the investor); the name of one already saved updates it. Once
 *   saved it is listed under Presets.
 *
 * Names are the investor's own words and are sent only to the scenario route.
 */

type Named = { id: string; name: string; inputs: InvestorInputs | null; olderEngine: boolean; createdAt: string; updatedAt: string };
type Case = { key: string; name: string; inputs: InvestorInputs };

const API = "/api/engagement/scenarios/named";
const MAX = 5;
const NAME_MAX = 60;
const FOCUS = "focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:ring-offset-2 focus-visible:outline-none";
const quiet = `min-h-8 rounded-full px-2.5 text-[13px] font-medium text-fg-mid hover:bg-[#f1f1ee] hover:text-fg disabled:opacity-40 ${FOCUS}`;
const icon = `inline-flex h-8 w-8 items-center justify-center rounded-full text-fg-mid hover:bg-[#f1f1ee] hover:text-fg disabled:opacity-40 ${FOCUS}`;
const panel =
  "border-line absolute z-30 mt-2 max-h-[min(80vh,40rem)] overflow-y-auto rounded-2xl border bg-white p-4 shadow-[0_12px_40px_rgba(0,0,0,0.14)]";
const heading = "text-fg-mid px-2 text-[12px] font-semibold tracking-[0.06em] uppercase";

async function readJson(res: Response): Promise<Record<string, unknown>> {
  try {
    return (await res.json()) as Record<string, unknown>;
  } catch {
    return {};
  }
}

function same(a: InvestorInputs, b: InvestorInputs): boolean {
  // Values are numbers, except the firm terms (an object), which compare by content.
  return Object.keys(a).every((k) => a[k] === b[k] || (typeof a[k] === "object" && JSON.stringify(a[k]) === JSON.stringify(b[k])));
}

const clean = (s: string) => s.replace(/\s+/g, " ").trim();

function Chevron({ open }: { open: boolean }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 12 12" className={`h-3 w-3 transition-transform ${open ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M2.5 4.5L6 8l3.5-3.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Pencil() {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.5">
      <path d="M10.5 2.5l3 3L5 14H2v-3l8.5-8.5z" strokeLinejoin="round" />
    </svg>
  );
}

function Bin() {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.5">
      <path d="M2.5 4h11M6 4V2.5h4V4M4 4l.7 9.5h6.6L12 4M6.8 6.5v5M9.2 6.5v5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** The usual reset (circular arrow) icon. */
function ResetIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.6">
      <path d="M2.5 8a5.5 5.5 0 1 0 1.7-4" strokeLinecap="round" />
      <path d="M2.5 2.5v3.2h3.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Check({ on }: { on: boolean }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" className={`h-4 w-4 shrink-0 ${on ? "text-[#2f4bc0]" : "invisible"}`} fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M3 8.5l3.2 3L13 4.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Close on a click outside or Escape; focus goes back to the button. */
function useDismiss(open: boolean, close: () => void, wrap: RefObject<HTMLDivElement | null>, button: RefObject<HTMLButtonElement | null>) {
  useEffect(() => {
    if (!open) return;
    const down = (e: PointerEvent) => {
      if (wrap.current && !wrap.current.contains(e.target as Node)) close();
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        close();
        button.current?.focus();
      }
    };
    document.addEventListener("pointerdown", down);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", down);
      document.removeEventListener("keydown", key);
    };
  }, [open, close, wrap, button]);
}

function MenuButton({
  label,
  wide,
  open,
  primary,
  compact,
  controls,
  buttonRef,
  onClick,
}: {
  label: string;
  /** A label longer than the row's fixed width (the case in use): sized to it. */
  wide?: boolean;
  open: boolean;
  primary?: boolean;
  /** The lab's action row: the row's size and width (LAB_ACTION). */
  compact?: boolean;
  controls: string;
  buttonRef: RefObject<HTMLButtonElement | null>;
  onClick: () => void;
}) {
  const look = compact
    ? `${LAB_ACTION} ${wide ? "sm:w-auto sm:max-w-[22rem] sm:px-4" : ""} ${primary ? LAB_ACTION_PRIMARY : LAB_ACTION_OFF}`
    : `inline-flex min-h-10 items-center gap-1.5 rounded-full px-4 text-[14px] font-medium ${FOCUS} ${
        primary ? "bg-[#4060DC] text-white hover:bg-[#3550c4]" : "border border-black bg-white text-fg hover:bg-black hover:text-white"
      }`;
  return (
    <button
      ref={buttonRef}
      type="button"
      aria-expanded={open}
      aria-controls={controls}
      onClick={onClick}
      className={look}
    >
      <span className="truncate">{label}</span>
      <Chevron open={open} />
    </button>
  );
}

/**
 * Spaarke's presets as the host groups them (the v5 lab: business scenarios, and firm mixes that are not segments).
 * `pick` opens the case on its own values (Ralph, 2026-12-15): choosing a case always goes to that case.
 */
export type PresetGroup = { heading: string; items: { key: string; label: string; on: boolean; pick: () => void }[] };

export function ScenarioMenus({
  engine = "investor",
  value,
  baseline,
  presets,
  locked,
  onOpen,
  onReset,
  groups,
  compact = false,
  presetsLabel,
}: {
  /**
   * The Presets button's text: the case in use (owner, 2026-12-14: "Plan Case (Used in Pitch Deck)"
   * by default), so the button says what the lab shows. Without it the button reads "Presets".
   */
  presetsLabel?: string;
  /** In place of the set's presets: the host's groups, each item applied by the host (Ralph's UAT, 2026-12-13). */
  groups?: PresetGroup[];
  /** Reset, as an icon at the top right of the Presets menu (Ralph's UAT, 2026-12-13). */
  onReset?: () => void;
  /** Sized for the lab's action row; the menus open to the left, under their buttons. */
  compact?: boolean;
  /** The served engine the named-scenario routes take: "investor" or "investor-v5". */
  engine?: string;
  value: InvestorInputs;
  baseline: InvestorInputs;
  presets?: InvestorPreset[];
  /** A change from the assistant is under review: nothing is saved or opened until it is kept or discarded. */
  locked: boolean;
  /** Puts a scenario in the lab; the name is for the note that says what changed. */
  onOpen: (inputs: InvestorInputs, name: string) => void;
}) {
  const [menu, setMenu] = useState<"presets" | "save" | null>(null);
  const [named, setNamed] = useState<Named[] | null>(null);
  // The saved scenario last put in the lab: Save offers its name, to update it.
  // The saved scenario chosen or saved on this visit; null once a case is chosen; undefined before either.
  const [openedId, setOpenedId] = useState<string | null | undefined>(undefined);
  const [name, setName] = useState("");
  const [renaming, setRenaming] = useState<{ id: string; name: string } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const presetsWrap = useRef<HTMLDivElement | null>(null);
  const saveWrap = useRef<HTMLDivElement | null>(null);
  const presetsButton = useRef<HTMLButtonElement | null>(null);
  const saveButton = useRef<HTMLButtonElement | null>(null);
  const nameRef = useRef<HTMLInputElement | null>(null);
  const id = useId();

  const cases: Case[] = [
    ...(presets?.some((p) => p.id === "base") ? [] : [{ key: "base", name: "Standard", inputs: baseline }]),
    ...(presets ?? []).map((p) => ({ key: p.id, name: p.id === "base" ? "Standard" : p.label, inputs: { ...baseline, ...p.inputs } })),
  ];

  const load = useCallback(async () => {
    try {
      const res = await fetch(`${API}?engine=${engine}`, { cache: "no-store" });
      const body = await readJson(res);
      setNamed(res.ok && Array.isArray(body.scenarios) ? (body.scenarios as Named[]) : []);
      if (!res.ok) setNote(typeof body.error === "string" ? body.error : "Your scenarios could not be loaded.");
    } catch {
      setNamed([]);
      setNote("Your scenarios could not be loaded. Check your connection.");
    }
  }, [engine]);

  useEffect(() => {
    void load();
  }, [load]);

  const close = useCallback(() => {
    setMenu(null);
    setRenaming(null);
    setConfirmDelete(null);
    setNote("");
  }, []);
  useDismiss(menu === "presets", close, presetsWrap, presetsButton);
  useDismiss(menu === "save", close, saveWrap, saveButton);

  const toggle = (which: "presets" | "save") => {
    if (menu === which) return close();
    setRenaming(null);
    setConfirmDelete(null);
    setNote("");
    if (which === "save") {
      const opened = named?.find((n) => n.id === openedId);
      setName(opened ? opened.name : "");
      setTimeout(() => nameRef.current?.focus(), 0);
    }
    setMenu(which);
  };

  const call = async (method: "POST" | "PATCH" | "DELETE", body: Record<string, unknown>): Promise<Record<string, unknown> | null> => {
    setBusy(true);
    setNote("");
    try {
      const res = await fetch(API, { method, headers: { "content-type": "application/json" }, body: JSON.stringify({ engine, ...body }) });
      const out = await readJson(res);
      if (!res.ok) {
        setNote(typeof out.error === "string" ? out.error : "That did not work. Please try again.");
        return null;
      }
      await load();
      return out;
    } catch {
      setNote("That did not work. Check your connection.");
      return null;
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    const n = clean(name);
    if (!n) {
      setNote("Give it a name first.");
      nameRef.current?.focus();
      return;
    }
    const existing = named?.find((x) => x.name.toLowerCase() === n.toLowerCase());
    if (existing) {
      if (await call("PATCH", { id: existing.id, inputs: value })) {
        setOpenedId(existing.id);
        setNote(`Updated “${existing.name}”. It is under Presets.`);
      }
      return;
    }
    if ((named?.length ?? 0) >= MAX) {
      setNote(`You have ${MAX} saved. Delete one under Presets, or use the name of one to update it.`);
      return;
    }
    const out = await call("POST", { name: n, inputs: value });
    const s = out?.scenario as Named | undefined;
    if (s) {
      setOpenedId(s.id);
      setNote(`Saved “${s.name}”. It is under Presets.`);
    }
  };

  const rename = async () => {
    if (!renaming) return;
    const n = clean(renaming.name);
    if (!n) return setNote("Give it a name first.");
    if (await call("PATCH", { id: renaming.id, name: n })) setRenaming(null);
  };

  const remove = async (n: Named) => {
    setConfirmDelete(null);
    if ((await call("DELETE", { id: n.id })) && openedId === n.id) setOpenedId(null);
  };

  const choose = (inputs: InvestorInputs, label: string, savedId: string | null) => {
    onOpen(inputs, label);
    setOpenedId(savedId);
    close();
    presetsButton.current?.focus();
  };

  // The saved scenario now open, if any (Ralph's review, 2026-12-15): it alone takes the check and names
  // the menu button; the case it was built on is marked as its starting point, not checked as well.
  // A saved scenario with the same values as a case (one saved without changes) must not hold the menu
  // (Ralph, 2026-12-15): once a case is chosen it is the case; before any choice on this visit, a case
  // whose values match wins over a saved scenario that matches too.
  const caseShown = cases.some((c) => same(c.inputs, value));
  const ownOpen =
    openedId === null
      ? null
      : openedId !== undefined
        ? (named?.find((n) => n.id === openedId && n.inputs && same(n.inputs, value)) ?? null)
        : caseShown
          ? null
          : (named?.find((n) => n.inputs && same(n.inputs, value)) ?? null);

  const item = (key: string, label: string, inputs: InvestorInputs, savedId: string | null, extra?: ReactNode) => {
    const on = same(inputs, value);
    return (
      <li key={key} className="flex items-center gap-1">
        <button
          type="button"
          disabled={busy || locked}
          aria-current={on ? "true" : undefined}
          onClick={() => choose(inputs, label, savedId)}
          className={`flex min-h-10 min-w-0 flex-1 items-center gap-2 rounded-lg px-2 text-left text-[15px] hover:bg-[#f1f1ee] disabled:opacity-50 ${on ? "font-medium" : ""} ${FOCUS}`}
        >
          <Check on={on} />
          <span className="[overflow-wrap:anywhere]">{label}</span>
        </button>
        {extra}
      </li>
    );
  };

  return (
    <div className={compact ? "contents print:hidden" : "flex items-center gap-2 print:hidden"}>
      {/* First in the lab's action row (owner, 2026-12-14), before the Builder. */}
      <div ref={presetsWrap} className={compact ? `order-first sm:relative ${presetsLabel ? "col-span-3 sm:col-span-1" : ""}` : "relative"}>
        <MenuButton label={ownOpen?.name ?? presetsLabel ?? "Presets"} wide={Boolean(ownOpen || presetsLabel)} compact={compact} open={menu === "presets"} controls={`${id}-presets`} buttonRef={presetsButton} onClick={() => toggle("presets")} />
        {menu === "presets" && (
          <div id={`${id}-presets`} role="dialog" aria-label="Presets" className={`${panel} ${compact ? "left-0 w-full sm:w-[min(22rem,calc(100vw-2rem))]" : "right-0 w-[min(22rem,calc(100vw-2rem))]"}`}>
            {onReset && (
              <button
                type="button"
                disabled={busy || locked}
                aria-label="Reset: put every assumption back to the selected scenario's values"
                title="Reset"
                onClick={() => {
                  close();
                  presetsButton.current?.focus();
                  onReset();
                }}
                className={`${icon} absolute top-3 right-3`}
              >
                <ResetIcon />
              </button>
            )}
            {groups ? (
              groups.map((g, gi) => (
                <div key={g.heading} className={gi > 0 ? "mt-4" : ""}>
                  <h3 className={heading}>{g.heading}</h3>
                  <ul className="mt-1">
                    {g.items.map((it) => {
                      const on = it.on && !ownOpen;
                      const startsHere = it.on && Boolean(ownOpen);
                      return (
                        <li key={it.key}>
                          <button
                            type="button"
                            disabled={busy || locked}
                            aria-current={on ? "true" : undefined}
                            onClick={() => {
                              close();
                              presetsButton.current?.focus();
                              // Choosing a case opens that case on its own values (Ralph, 2026-12-15), the checked one
                              // included: any changes on screen would otherwise still win and nothing would switch.
                              setOpenedId(null);
                              it.pick();
                            }}
                            className={`flex min-h-10 w-full items-center gap-2 rounded-lg px-2 text-left text-[15px] hover:bg-[#f1f1ee] disabled:opacity-50 ${on ? "font-medium" : ""} ${FOCUS}`}
                          >
                            <Check on={on} />
                            <span className="min-w-0">
                              <span className="block [overflow-wrap:anywhere]">{it.label}</span>
                              {startsHere && (
                                <span className="text-fg-low block text-[12px]" data-starts-here="">
                                  Starting point of {ownOpen!.name}
                                </span>
                              )}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))
            ) : (
              <>
                <h3 className={heading}>Spaarke&rsquo;s presets</h3>
                <ul className="mt-1">{cases.map((c) => item(`case-${c.key}`, c.name, c.inputs, null))}</ul>
              </>
            )}

            <h3 className={`${heading} mt-4`}>
              Your scenarios <span className="font-normal tracking-normal normal-case">({named?.length ?? 0} of {MAX}, only you see them)</span>
            </h3>
            {named === null ? (
              <p className="text-fg-mid mt-1 px-2 text-[14px]">Loading…</p>
            ) : named.length === 0 ? (
              <p className="text-fg-mid mt-1 px-2 text-[14px]">Scenarios you save appear here.</p>
            ) : (
              <ul className="mt-1">
                {named.map((n) =>
                  renaming?.id === n.id ? (
                    <li key={n.id} className="py-1">
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          void rename();
                        }}
                        className="flex gap-1.5"
                      >
                        <label className="sr-only" htmlFor={`${id}-rename`}>
                          New name for {n.name}
                        </label>
                        <input
                          id={`${id}-rename`}
                          autoFocus
                          value={renaming.name}
                          maxLength={NAME_MAX}
                          onChange={(e) => setRenaming({ ...renaming, name: e.target.value })}
                          className={`border-line-strong min-h-9 min-w-0 flex-1 rounded-lg border px-2.5 text-[14px] ${FOCUS}`}
                        />
                        <button type="submit" disabled={busy} className={`${quiet} text-[#2f4bc0]`}>
                          Save
                        </button>
                        <button type="button" onClick={() => setRenaming(null)} className={quiet}>
                          Cancel
                        </button>
                      </form>
                    </li>
                  ) : confirmDelete === n.id ? (
                    <li key={n.id} className="flex flex-wrap items-center justify-between gap-2 px-2 py-1.5">
                      <span className="text-[14px] [overflow-wrap:anywhere]">Delete “{n.name}”?</span>
                      <span className="flex gap-1">
                        <button type="button" disabled={busy} onClick={() => void remove(n)} className={`min-h-8 rounded-full bg-[#8b2525] px-3 text-[13px] font-medium text-white ${FOCUS}`}>
                          Delete
                        </button>
                        <button type="button" onClick={() => setConfirmDelete(null)} className={quiet}>
                          Keep it
                        </button>
                      </span>
                    </li>
                  ) : (
                    (() => {
                      const tools = (
                        <>
                          {n.inputs && (
                            <button type="button" disabled={busy} onClick={() => setRenaming({ id: n.id, name: n.name })} className={icon} aria-label={`Rename ${n.name}`} title="Rename">
                              <Pencil />
                            </button>
                          )}
                          <button type="button" disabled={busy} onClick={() => setConfirmDelete(n.id)} className={icon} aria-label={`Delete ${n.name}`} title="Delete">
                            <Bin />
                          </button>
                        </>
                      );
                      return n.inputs ? (
                        item(n.id, n.name, n.inputs, n.id, tools)
                      ) : (
                        <li key={n.id} className="flex items-center gap-1">
                          <div className="min-w-0 flex-1 px-2 py-1.5 pl-8">
                            <p className="text-[15px] [overflow-wrap:anywhere]">{n.name}</p>
                            <p className="text-fg-low text-[12px]">No longer opens with today&rsquo;s model</p>
                          </div>
                          {tools}
                        </li>
                      );
                    })()
                  ),
                )}
              </ul>
            )}
            {note && (
              <p role="status" className="text-fg-mid mt-2 px-2 text-[13px]">
                {note}
              </p>
            )}
            <p className="text-fg-low mt-3 px-2 text-[12px] leading-relaxed">Spaarke&rsquo;s presets are illustrative, not a forecast.</p>
          </div>
        )}
      </div>

      {/* In the lab's row Save is last, at the far right (Ralph's UAT, 2026-12-13); the save line is left of the buttons (2026-12-16). */}
      <div ref={saveWrap} className={compact ? "sm:relative sm:order-[100]" : "relative"}>
        <MenuButton label="Save" primary compact={compact} open={menu === "save"} controls={`${id}-save`} buttonRef={saveButton} onClick={() => toggle("save")} />
        {menu === "save" && (
          <div id={`${id}-save`} role="dialog" aria-label="Save this scenario" className={`${panel} ${compact ? "left-0 w-full sm:left-auto sm:right-0 sm:w-[min(24rem,calc(100vw-2rem))]" : "right-0 w-[min(24rem,calc(100vw-2rem))]"}`}>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void save();
              }}
              className="flex gap-2"
            >
              <label className="sr-only" htmlFor={`${id}-name`}>
                Name for this scenario
              </label>
              <input
                id={`${id}-name`}
                ref={nameRef}
                value={name}
                maxLength={NAME_MAX}
                disabled={locked}
                onChange={(e) => setName(e.target.value)}
                placeholder="Name"
                className={`border-line-strong min-h-10 min-w-0 flex-1 rounded-xl border bg-white px-3 text-[15px] disabled:bg-[#f6f6f4] ${FOCUS}`}
              />
              <button
                type="submit"
                disabled={busy || locked || named === null}
                className={`min-h-10 rounded-xl bg-[#4060DC] px-4 text-[14px] font-medium text-white hover:bg-[#3550c4] disabled:opacity-40 ${FOCUS}`}
              >
                Save
              </button>
            </form>
            {note && (
              <p role="status" className="text-fg-mid mt-2 text-[13px]">
                {note}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
