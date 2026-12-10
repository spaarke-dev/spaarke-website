"use client";

import { useAdminRequest } from "@/components/admin/useAdminRequest";

type Mark = { id: string; name: string; trigger: string; done: boolean; marked: boolean };

/**
 * "Mark done" and "Undo" for the stages Ralph completes by hand: the intro
 * call, "Mark answered" for a more-information request, and the closing
 * stages (investor raise FR-13, FR-24). A stage its event already completed
 * shows nothing here. Each click logs one `stage.marked` entry.
 */
export function StageMarks({ slug, contactId, who, marks }: { slug: string; contactId: string; who: string; marks: Mark[] }) {
  const { send, busy, error } = useAdminRequest();
  const shown = marks.filter((m) => !m.done || m.marked);
  if (!shown.length) return null;
  const mark = (id: string, done: boolean) =>
    void send(`/api/admin/campaigns/${slug}/members/${contactId}/stages`, "POST", { stageId: id, done });
  return (
    <div className="flex flex-col items-start gap-1">
      {shown.map((m) => {
        const text = m.done ? `Undo ${m.name}` : m.trigger === "more_info_answered" ? "Mark answered" : `Mark ${m.name} done`;
        return (
          <button
            key={m.id}
            type="button"
            disabled={busy}
            onClick={() => mark(m.id, !m.done)}
            aria-label={`${text} for ${who}`}
            className={`text-left text-xs underline-offset-2 hover:underline disabled:opacity-50 ${m.done ? "text-fg-mid" : "text-spaarke-blue"}`}
          >
            {text}
          </button>
        );
      })}
      {error ? (
        <span role="alert" className="text-xs text-[#c42b1c]">
          {error}
        </span>
      ) : null}
    </div>
  );
}
