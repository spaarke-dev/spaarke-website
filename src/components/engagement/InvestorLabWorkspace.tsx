"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { InvestorLab } from "@/components/scenario/investor/InvestorLab";
import type { InvestorReference } from "@/components/scenario/investor/Results";
import type { LabStatus } from "@/components/scenario/chrome";
import { INVESTOR_VIEW_IDS, investorViews } from "@/components/scenario/investor/views";
import { investorViewsV5 } from "@/components/scenario/investor/views-v5";
import { clearViewDetail, setViewDetail } from "./view-detail";
import { ScenarioMenus } from "./ScenarioMenus";
import { AboutScenarioLab } from "./AboutScenarioLab";
import type { InvestorInputs } from "@/lib/scenario/investor";
import type { InvestorV5Inputs } from "@/lib/scenario/commercial/types";
import type { Snapshot } from "@/lib/scenario/types";

/**
 * The Scenario Lab in the investor workspace (Engagement Method FR-27, FR-12).
 * The approved set is the baseline; the participant's own working copy
 * autosaves privately to the server through the scenario routes, the same on
 * every device. Sharing with colleagues in the engagement is one explicit,
 * confirmed step. Every investor sees the same views: there is no setting to
 * choose them, and the staff-only dilution view is never part of this bundle.
 * Nothing here logs or sends assumptions anywhere but those routes.
 *
 * The edition is the model the program is served (BP-02 FR-80): investor-v4,
 * or investor-v5 once its set is approved. The routes accept only the served
 * engine, so the page and the routes cannot disagree.
 */

/** Assumptions by key: both editions' inputs, read and written by key. */
type Values = Record<string, number>;
type Preset = { id: string; label: string; inputs: Values };

type Shared = {
  id: string;
  engineVersion: string;
  openInputs: Values | null;
  olderEngine: boolean;
  author: { contactId: string; name: string };
  title?: string;
  createdAt: string;
};

type SaveState = "idle" | "loading" | "saving" | "saved" | "conflict" | "error";

const API = "/api/engagement/scenarios";
/** The view title, as investor-sections' H1 (not imported: that module is server-only). */
const H1 = "font-display text-[32px] leading-tight font-medium tracking-[-0.02em] sm:text-[40px]";
const SAVE_DELAY_MS = 800;

async function readJson(res: Response): Promise<Record<string, unknown>> {
  try {
    return (await res.json()) as Record<string, unknown>;
  } catch {
    return {};
  }
}

function when(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

export function InvestorLabWorkspace({
  edition = "v4",
  initialPreset,
  baseline,
  status,
  disclosure,
  presets,
  reference,
  startGuided,
  held,
  heldMissing,
  engagementName,
  ownContactId,
  title,
  versionLabel,
  lead,
  headingId,
}: {
  /** The model the program is served; v4 until the v5 set is approved. */
  edition?: "v4" | "v5";
  /** v5: the preset the published assumptions match (the set's default). */
  initialPreset?: string;
  baseline: Values;
  status: LabStatus;
  disclosure?: string;
  presets?: Preset[];
  reference?: InvestorReference;
  /** Open the guided walkthrough on load (from Overview's link). */
  startGuided?: boolean;
  /** A change the assistant modeled (FR-40): applied over the working copy, unsaved until kept. */
  held?: Values;
  /** The link named a change that has expired or is not theirs. */
  heldMissing?: boolean;
  engagementName: string;
  ownContactId: string;
  /** The page's title and lead: the title row also carries the save line. */
  title: string;
  /** "Engine v05.02 | Model v05.01", shown small under the title (Ralph, 2026-12-12). */
  versionLabel?: string;
  lead: string;
  headingId: string;
}) {
  const engine = edition === "v5" ? "investor-v5" : "investor";
  const views = edition === "v5" ? investorViewsV5 : investorViews;
  // Before the first save the lab opens on the set's default case, if it names one (v5: premium).
  const opening = { ...baseline, ...(presets?.find((p) => p.id === initialPreset)?.inputs ?? {}) };
  const [value, setValue] = useState<Values>(opening);
  const [save, setSave] = useState<SaveState>("loading");
  const [message, setMessage] = useState("");
  // A change waits a moment before it is saved; until then it is unsaved.
  const [dirty, setDirty] = useState(false);
  const [shared, setShared] = useState<Shared[] | null>(null);
  const [pending, setPending] = useState<Snapshot<Values> | null>(null);
  // Sharing one of the investor's named scenarios carries its name (FR-41).
  const [pendingName, setPendingName] = useState<string | null>(null);
  const [sharing, setSharing] = useState(false);
  const [shareNote, setShareNote] = useState("");
  // The assistant's change, applied but not saved: what to go back to on Discard.
  const [review, setReview] = useState<Values | null>(null);
  const [heldNote, setHeldNote] = useState(heldMissing ? "That change from the assistant has expired. Ask again to model it." : "");
  const etag = useRef<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const loaded = useRef(false);
  const dialog = useRef<HTMLDivElement | null>(null);

  // The model view: opened by address from an assistant citation (?view=funding),
  // and reported to the assistant by its id only (EM FR-28).
  const asked = useSearchParams().get("view");
  const [labView, setLabView] = useState<string>(INVESTOR_VIEW_IDS[0]);
  // After a preset or saved scenario is opened: the models its changes reach.
  const [openedNote, setOpenedNote] = useState<{ name: string; views: string[] } | null>(null);
  useEffect(() => {
    if (asked && (INVESTOR_VIEW_IDS as readonly string[]).includes(asked)) setLabView(asked);
  }, [asked]);
  useEffect(() => {
    setViewDetail({ labView });
  }, [labView]);
  useEffect(() => () => clearViewDetail(), []);

  const loadShared = useCallback(async () => {
    try {
      const res = await fetch(`${API}/shared?engine=${engine}`, { cache: "no-store" });
      const body = await readJson(res);
      setShared(res.ok && Array.isArray(body.scenarios) ? (body.scenarios as Shared[]) : []);
    } catch {
      setShared([]);
    }
  }, [engine]);

  // The working copy, once, then the colleagues' shared scenarios.
  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const res = await fetch(`${API}/work?engine=${engine}`, { cache: "no-store" });
        const body = await readJson(res);
        const work = body.work as { inputs: Values; etag: string } | null | undefined;
        if (!live) return;
        const saved = res.ok && work ? work.inputs : opening;
        if (res.ok && work) {
          setValue(work.inputs);
          etag.current = work.etag || null;
        }
        if (res.ok && held && Object.keys(held).length) {
          setValue({ ...saved, ...held });
          setReview(saved);
        }
        if (held || heldMissing) {
          // The id has done its work; a reload shows the saved scenario.
          const url = new URL(window.location.href);
          url.searchParams.delete("open");
          window.history.replaceState(null, "", url.toString());
        }
        setSave(res.ok ? "idle" : "error");
        if (!res.ok) setMessage(typeof body.error === "string" ? body.error : "Your saved scenario could not be loaded.");
      } catch {
        if (live) {
          setSave("error");
          setMessage("Your saved scenario could not be loaded.");
        }
      } finally {
        loaded.current = true;
      }
    })();
    void loadShared();
    return () => {
      live = false;
    };
    // Once, on arrival: the held change belongs to this page load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadShared]);

  const persist = useCallback(async (inputs: Values) => {
    setSave("saving");
    try {
      const res = await fetch(`${API}/work`, {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ engine, inputs, etag: etag.current }),
      });
      const body = await readJson(res);
      if (res.ok) {
        etag.current = typeof body.etag === "string" ? body.etag : etag.current;
        setSave("saved");
        setMessage("");
      } else if (res.status === 409) {
        setSave("conflict");
        setMessage(typeof body.error === "string" ? body.error : "This scenario changed on another device.");
      } else {
        // An invalid combination is shown by the lab itself; it is saved once it is valid again.
        setSave(res.status === 400 ? "idle" : "error");
        setMessage(res.status === 400 ? "" : typeof body.error === "string" ? body.error : "That was not saved. Please try again.");
      }
    } catch {
      setSave("error");
      setMessage("That was not saved. Check your connection.");
    }
  }, [engine]);

  const change = (next: Values) => {
    setValue(next);
    // Under review, edits stay unsaved too until the participant keeps them.
    if (!loaded.current || save === "conflict" || review) return;
    setDirty(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      setDirty(false);
      void persist(next);
    }, SAVE_DELAY_MS);
  };

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  useEffect(() => {
    if (pending) dialog.current?.focus();
  }, [pending]);

  const confirmShare = async () => {
    if (!pending) return;
    setSharing(true);
    try {
      const res = await fetch(`${API}/share`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ engine, inputs: pending.inputs, ...(pendingName ? { name: pendingName } : {}) }),
      });
      const body = await readJson(res);
      if (res.ok) {
        setShareNote("Shared. Colleagues in your workspace can open it below.");
        setPending(null);
        void loadShared();
      } else {
        setShareNote(typeof body.error === "string" ? body.error : "That was not shared. Please try again.");
      }
    } catch {
      setShareNote("That was not shared. Check your connection.");
    } finally {
      setSharing(false);
    }
  };

  /**
   * Opens a preset or saved scenario. A preset changes only some assumptions
   * (the presets move launches, margins, budgets and funding), so when the
   * model on screen uses none of them its figures do not move; the note says
   * so and links to the models that do change (Ralph, 2026-12-09).
   */
  const openScenario = (next: Values, name: string) => {
    const keys = Object.keys(next).filter((k) => next[k] !== value[k]);
    const reached = views.filter((v) => v.fields.some((f) => keys.includes(f.key))).map((v) => v.id);
    change(next);
    setOpenedNote({ name, views: reached });
  };
  const pickView = (id: string) => {
    setLabView(id);
    setOpenedNote(null);
  };
  const unaffected = openedNote !== null && !openedNote.views.includes(labView);
  const viewTitle = (id: string) => views.find((v) => v.id === id)?.title ?? id;

  const open = (s: Shared) => {
    if (!s.openInputs) return;
    change(s.openInputs);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Just Saved or Unsaved (Ralph, 2026-12-09); a failure still says what went wrong.
  const saveLine = save === "loading" ? "" : review || save === "saving" || dirty ? "Unsaved" : save === "saved" || save === "idle" ? "Saved" : message;

  const keepHeld = () => {
    setReview(null);
    setHeldNote("");
    void persist(value);
  };
  const discardHeld = () => {
    if (review) setValue(review);
    setReview(null);
    setHeldNote("");
  };

  return (
    <div className="grid gap-6">
      <header className="pt-8">
        <h1 id={headingId} className={H1}>
          {title}
        </h1>
        {versionLabel ? <p className="text-fg-mid mt-1 text-[13px]">{versionLabel}</p> : null}
        <p className="text-fg-mid mt-3 text-[17px] leading-relaxed">{lead}</p>
        <AboutScenarioLab />
      </header>

      {unaffected && openedNote && (
        <div role="status" className="border-line flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl border bg-[#f6f6f4] px-5 py-4 print:hidden">
          <p className="min-w-0 flex-1 text-[15px]">
            {openedNote.views.length === 0 ? (
              <>&ldquo;{openedNote.name}&rdquo; is in the lab. It matches what was already there, so nothing changed.</>
            ) : (
              <>
                &ldquo;{openedNote.name}&rdquo; is in the lab. It changes assumptions that {viewTitle(labView)} does not use, so these figures stay the same. See the
                difference in:
              </>
            )}
          </p>
          <div className="flex flex-wrap gap-2">
            {(["network", "funding", "maturity", "budget"] as const)
              .filter((v) => openedNote.views.includes(v))
              .slice(0, 3)
              .map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => pickView(v)}
                  className="min-h-10 rounded-full border border-black bg-white px-4 text-[14px] font-medium hover:bg-black hover:text-white focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:ring-offset-2 focus-visible:outline-none"
                >
                  {viewTitle(v)}
                </button>
              ))}
            <button type="button" onClick={() => setOpenedNote(null)} className="text-fg-mid min-h-10 px-2 text-[14px] underline">
              Dismiss
            </button>
          </div>
        </div>
      )}

      {(review || heldNote) && (
        <div role="status" className="border-line flex flex-wrap items-center gap-3 rounded-2xl border bg-[#f6f6f4] px-5 py-4 print:hidden">
          <p className="min-w-0 flex-1 text-[15px]">
            {review ? "The change from Spaarke’s AI assistant is applied below and not saved. Keep it to save it as your scenario, or discard it." : heldNote}
          </p>
          {review ? (
            <div className="flex gap-2">
              <button type="button" onClick={keepHeld} className="min-h-10 rounded-full bg-[#4060DC] px-4 text-[14px] font-medium text-white focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:ring-offset-2 focus-visible:outline-none">
                Keep this change
              </button>
              <button type="button" onClick={discardHeld} className="min-h-10 rounded-full border border-black px-4 text-[14px] font-medium hover:bg-black hover:text-white focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:ring-offset-2 focus-visible:outline-none">
                Discard
              </button>
            </div>
          ) : (
            <button type="button" onClick={() => setHeldNote("")} className="text-fg-mid min-h-10 px-2 text-[14px] underline">
              Dismiss
            </button>
          )}
        </div>
      )}

      <InvestorLab
        {...(edition === "v5"
          ? { edition: "v5" as const, value: value as unknown as InvestorV5Inputs, baseline: baseline as unknown as InvestorV5Inputs, onChange: change as unknown as (n: InvestorV5Inputs) => void, presets: presets as { id: string; label: string; inputs: Partial<InvestorV5Inputs> }[] | undefined }
          : { value: value as unknown as InvestorInputs, baseline: baseline as unknown as InvestorInputs, onChange: change as unknown as (n: InvestorInputs) => void, presets: presets as { id: string; label: string; inputs: Partial<InvestorInputs> }[] | undefined })}
        initialPreset={initialPreset}
        status={status}
        disclosure={disclosure}
        presetPills={false}
        reference={reference}
        startGuided={startGuided}
        view={labView}
        onViewChange={pickView}
        // One action row above the model menu (Ralph, 2026-12-13). Save keeps a named version;
        // the working scenario saves as you go (Ralph, 2026-12-09).
        menus={<ScenarioMenus compact engine={engine} value={value} baseline={baseline} presets={presets} locked={review !== null} onOpen={openScenario} />}
        rowEnd={
          <>
            <p aria-live="polite" className={`text-[14px] ${save === "error" || save === "conflict" ? "text-[#8b2525]" : "text-fg-mid"}`}>
              {saveLine}
            </p>
            {save === "conflict" && (
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="min-h-9 rounded-full border border-black px-4 text-[13px] font-medium hover:bg-black hover:text-white focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:ring-offset-2 focus-visible:outline-none"
              >
                Reload
              </button>
            )}
          </>
        }
        onShareRequest={(s: Snapshot<object>) => {
          setShareNote("");
          setPendingName(null);
          setPending(s as unknown as Snapshot<Values>);
        }}
      />

      {pending && (
        <div
          ref={dialog}
          tabIndex={-1}
          role="dialog"
          aria-modal="false"
          aria-labelledby="share-lab-h"
          onKeyDown={(e) => {
            if (e.key === "Escape") setPending(null);
          }}
          className="border-line rounded-2xl border bg-white p-5 focus-visible:outline-none"
        >
          <h2 id="share-lab-h" className="text-lg font-semibold tracking-tight">
            {pendingName ? <>Share &ldquo;{pendingName}&rdquo; with your colleagues?</> : "Share this scenario with your colleagues?"}
          </h2>
          <p className="text-fg-mid mt-2 max-w-2xl text-[15px] leading-relaxed">
            Everyone in {engagementName}&rsquo;s workspace will see these assumptions and their results, with your name and the
            time. A shared scenario does not change afterwards; your own working scenario stays private and keeps saving.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={sharing}
              onClick={() => void confirmShare()}
              className="min-h-10 rounded-full bg-black px-5 text-[14px] font-medium text-white hover:bg-[#333] focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:ring-offset-2 focus-visible:outline-none disabled:opacity-50"
            >
              {sharing ? "Sharing…" : "Share with colleagues"}
            </button>
            <button
              type="button"
              onClick={() => setPending(null)}
              className="border-line-strong min-h-10 rounded-full border bg-white px-5 text-[14px] font-medium hover:border-black focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:ring-offset-2 focus-visible:outline-none"
            >
              Cancel
            </button>
          </div>
          {shareNote && (
            <p role="status" className="text-fg-mid mt-3 text-[14px]">
              {shareNote}
            </p>
          )}
        </div>
      )}
      {!pending && shareNote && (
        <p role="status" className="text-fg-mid text-[14px]">
          {shareNote}
        </p>
      )}

      <section aria-labelledby="shared-lab-h" className="border-line border-t pt-6">
        <h2 id="shared-lab-h" className="text-lg font-semibold tracking-tight">
          Shared in your workspace
        </h2>
        {shared === null ? (
          <p className="text-fg-mid mt-2 text-[15px]">Loading…</p>
        ) : shared.length === 0 ? (
          <p className="text-fg-mid mt-2 max-w-2xl text-[15px] leading-relaxed">
            Nothing shared yet. Use Share, in the row above the model, to share the scenario in the lab with your colleagues.
          </p>
        ) : (
          <ul className="mt-3 grid gap-2">
            {shared.map((s) => (
              <li key={s.id} className="border-line flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-white px-4 py-3">
                <div className="min-w-0">
                  <p className="text-[15px] font-medium">
                    {s.title ? <span className="[overflow-wrap:anywhere]">{s.title} · </span> : null}
                    {s.author.contactId === ownContactId ? "You" : s.author.name}
                    <span className="text-fg-low font-normal"> · {when(s.createdAt)}</span>
                  </p>
                  {s.olderEngine && (
                    <p className="text-fg-low mt-0.5 text-[13px]">
                      Shared under an earlier version of the model; it opens over today&rsquo;s assumptions.
                    </p>
                  )}
                </div>
                {s.openInputs ? (
                  <button
                    type="button"
                    onClick={() => open(s)}
                    aria-label={`Open the scenario ${s.author.contactId === ownContactId ? "you" : s.author.name} shared, in place of your working scenario`}
                    className="border-line-strong min-h-10 rounded-full border bg-white px-4 text-[14px] font-medium hover:border-black focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:ring-offset-2 focus-visible:outline-none"
                  >
                    Open in the lab
                  </button>
                ) : (
                  <span className="text-fg-low text-[13px]">No longer opens with today&rsquo;s model</span>
                )}
              </li>
            ))}
          </ul>
        )}
        {shared && shared.length > 0 && (
          <p className="text-fg-low mt-3 text-[13px]">Opening one replaces your working scenario; the shared copy stays as it is.</p>
        )}
      </section>
    </div>
  );
}
