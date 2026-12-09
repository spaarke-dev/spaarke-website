"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { InvestorLab, type InvestorPreset } from "@/components/scenario/investor/InvestorLab";
import type { InvestorReference } from "@/components/scenario/investor/Results";
import type { LabStatus } from "@/components/scenario/chrome";
import { INVESTOR_VIEW_IDS } from "@/components/scenario/investor/views";
import { clearViewDetail, setViewDetail } from "./view-detail";
import type { InvestorInputs } from "@/lib/scenario/investor";
import type { Snapshot } from "@/lib/scenario/types";

/**
 * The Scenario Lab in the investor workspace (Engagement Method FR-27, FR-12).
 * The approved set is the baseline; the participant's own working copy
 * autosaves privately to the server through the scenario routes, the same on
 * every device. Sharing with colleagues in the engagement is one explicit,
 * confirmed step. Every investor sees the same views: there is no setting to
 * choose them, and the staff-only dilution view is never part of this bundle.
 * Nothing here logs or sends assumptions anywhere but those routes.
 */

type Shared = {
  id: string;
  engineVersion: string;
  openInputs: InvestorInputs | null;
  olderEngine: boolean;
  author: { contactId: string; name: string };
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
  baseline,
  status,
  disclosure,
  presets,
  reference,
  startGuided,
  engagementName,
  ownContactId,
  title,
  lead,
  headingId,
}: {
  baseline: InvestorInputs;
  status: LabStatus;
  disclosure?: string;
  presets?: InvestorPreset[];
  reference?: InvestorReference;
  /** Open the guided walkthrough on load (from Overview's link). */
  startGuided?: boolean;
  engagementName: string;
  ownContactId: string;
  /** The page's title and lead: the title row also carries the save line. */
  title: string;
  lead: string;
  headingId: string;
}) {
  const [value, setValue] = useState<InvestorInputs>(baseline);
  const [save, setSave] = useState<SaveState>("loading");
  const [message, setMessage] = useState("");
  // A change waits a moment before it is saved; until then it is unsaved.
  const [dirty, setDirty] = useState(false);
  const [shared, setShared] = useState<Shared[] | null>(null);
  const [pending, setPending] = useState<Snapshot<InvestorInputs> | null>(null);
  const [sharing, setSharing] = useState(false);
  const [shareNote, setShareNote] = useState("");
  const etag = useRef<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const loaded = useRef(false);
  const dialog = useRef<HTMLDivElement | null>(null);

  // The model view: opened by address from an assistant citation (?view=funding),
  // and reported to the assistant by its id only (EM FR-28).
  const asked = useSearchParams().get("view");
  const [labView, setLabView] = useState<string>(INVESTOR_VIEW_IDS[0]);
  useEffect(() => {
    if (asked && (INVESTOR_VIEW_IDS as readonly string[]).includes(asked)) setLabView(asked);
  }, [asked]);
  useEffect(() => {
    setViewDetail({ labView });
  }, [labView]);
  useEffect(() => () => clearViewDetail(), []);

  const loadShared = useCallback(async () => {
    try {
      const res = await fetch(`${API}/shared?engine=investor`, { cache: "no-store" });
      const body = await readJson(res);
      setShared(res.ok && Array.isArray(body.scenarios) ? (body.scenarios as Shared[]) : []);
    } catch {
      setShared([]);
    }
  }, []);

  // The working copy, once, then the colleagues' shared scenarios.
  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const res = await fetch(`${API}/work?engine=investor`, { cache: "no-store" });
        const body = await readJson(res);
        const work = body.work as { inputs: InvestorInputs; etag: string } | null | undefined;
        if (!live) return;
        if (res.ok && work) {
          setValue(work.inputs);
          etag.current = work.etag || null;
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
  }, [loadShared]);

  const persist = useCallback(async (inputs: InvestorInputs) => {
    setSave("saving");
    try {
      const res = await fetch(`${API}/work`, {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ engine: "investor", inputs, etag: etag.current }),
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
  }, []);

  const change = (next: InvestorInputs) => {
    setValue(next);
    if (!loaded.current || save === "conflict") return;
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
        body: JSON.stringify({ engine: "investor", inputs: pending.inputs }),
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

  const open = (s: Shared) => {
    if (!s.openInputs) return;
    change(s.openInputs);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Just Saved or Unsaved (Ralph, 2026-12-09); a failure still says what went wrong.
  const saveLine = save === "loading" ? "" : save === "saving" || dirty ? "Unsaved" : save === "saved" || save === "idle" ? "Saved" : message;

  return (
    <div className="grid gap-6">
      <header className="pt-8">
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
          <h1 id={headingId} className={H1}>
            {title}
          </h1>
          <div className="flex flex-wrap items-center gap-3 sm:ml-auto" aria-live="polite">
            <p className={`text-[14px] sm:text-right ${save === "error" || save === "conflict" ? "text-[#8b2525]" : "text-fg-mid"}`}>{saveLine}</p>
        {save === "conflict" && (
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="min-h-10 rounded-full border border-black px-4 text-[14px] font-medium hover:bg-black hover:text-white focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:ring-offset-2 focus-visible:outline-none"
          >
            Reload
          </button>
        )}
          </div>
        </div>
        <p className="text-fg-mid mt-3 text-[17px] leading-relaxed">{lead}</p>
      </header>

      <InvestorLab
        value={value}
        baseline={baseline}
        onChange={change}
        status={status}
        disclosure={disclosure}
        presets={presets}
        reference={reference}
        startGuided={startGuided}
        view={labView}
        onViewChange={setLabView}
        onShareRequest={(s) => {
          setShareNote("");
          setPending(s);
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
            Share this scenario with your colleagues?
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
            Nothing shared yet. Use Share above to share a scenario with your colleagues.
          </p>
        ) : (
          <ul className="mt-3 grid gap-2">
            {shared.map((s) => (
              <li key={s.id} className="border-line flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-white px-4 py-3">
                <div className="min-w-0">
                  <p className="text-[15px] font-medium">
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
