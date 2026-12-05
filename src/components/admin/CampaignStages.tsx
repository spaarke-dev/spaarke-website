"use client";

import { useState } from "react";
import { Badge } from "@/components/admin/Badge";
import { BUTTON, FIELD, QUIET, useAdminRequest } from "@/components/admin/useAdminRequest";

export type StageView = {
  id: string;
  name: string;
  text: string;
  audience: "spaarke" | "investor";
  /** The trigger in plain words, from the server (stages.ts TRIGGER_LABELS). */
  triggerLabel: string;
  enabled: boolean;
};

function StageForm({ slug, stage, onDone }: { slug: string; stage: StageView; onDone: () => void }) {
  const { send, busy, error } = useAdminRequest();

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const r = await send(`/api/admin/campaigns/${slug}/stages/${stage.id}`, "PATCH", {
      name: String(data.get("name") ?? ""),
      text: String(data.get("text") ?? ""),
    });
    if (r) onDone();
  }

  return (
    <form onSubmit={onSubmit} aria-label={`Edit stage ${stage.name}`} className="space-y-3 rounded-lg border border-line bg-surface p-3">
      <label className="flex flex-col gap-1 text-xs text-fg-mid">
        Name
        <input name="name" required maxLength={80} defaultValue={stage.name} className={FIELD} />
      </label>
      {stage.audience === "investor" ? (
        <label className="flex flex-col gap-1 text-xs text-fg-mid">
          What the investor sees
          <textarea name="text" rows={2} maxLength={400} defaultValue={stage.text} className={FIELD} />
        </label>
      ) : (
        <input type="hidden" name="text" value={stage.text} />
      )}
      <p className="text-xs text-fg-mid">Done when: {stage.triggerLabel}. The trigger does not change.</p>
      <div className="flex flex-wrap gap-2">
        <button type="submit" className={BUTTON} disabled={busy}>
          {busy ? "Saving" : "Save"}
        </button>
        <button type="button" className={QUIET} onClick={onDone} disabled={busy}>
          Cancel
        </button>
      </div>
      {error ? (
        <p role="alert" className="text-sm text-[#c42b1c]">
          {error}
        </p>
      ) : null}
    </form>
  );
}

function StageRow({
  slug,
  stage,
  index,
  count,
  move,
  moving,
}: {
  slug: string;
  stage: StageView;
  index: number;
  count: number;
  move: (from: number, to: number) => void;
  moving: boolean;
}) {
  const { send, busy, error } = useAdminRequest();
  const [editing, setEditing] = useState(false);

  if (editing) {
    return (
      <li>
        <StageForm slug={slug} stage={stage} onDone={() => setEditing(false)} />
      </li>
    );
  }

  return (
    <li className="rounded-lg border border-line bg-surface p-3 text-sm">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 [overflow-wrap:anywhere]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-fg-mid tabular-nums">{index + 1}.</span>
            <span className="font-medium">{stage.name}</span>
            <Badge tone={stage.audience === "investor" ? "blue" : "neutral"}>
              {stage.audience === "investor" ? "Investor" : "Spaarke"}
            </Badge>
            {stage.enabled ? null : <Badge>Off</Badge>}
          </div>
          {stage.text ? <div className="mt-1 text-fg-mid">{stage.text}</div> : null}
          <div className="mt-1 text-xs text-fg-low">Done when: {stage.triggerLabel}</div>
        </div>
        <label className="inline-flex items-center gap-2 text-xs">
          <input
            type="checkbox"
            checked={stage.enabled}
            disabled={busy}
            aria-label={`On, ${stage.name}`}
            onChange={(e) => void send(`/api/admin/campaigns/${slug}/stages/${stage.id}`, "PATCH", { enabled: e.target.checked })}
            className="h-4 w-4"
          />
          On
        </label>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <button type="button" className={QUIET} disabled={moving || index === 0} onClick={() => move(index, index - 1)} aria-label={`Move ${stage.name} up`}>
          Up
        </button>
        <button
          type="button"
          className={QUIET}
          disabled={moving || index === count - 1}
          onClick={() => move(index, index + 1)}
          aria-label={`Move ${stage.name} down`}
        >
          Down
        </button>
        <button type="button" className={QUIET} onClick={() => setEditing(true)} aria-label={`Edit ${stage.name}`}>
          Edit
        </button>
      </div>
      {error ? (
        <p role="alert" className="mt-2 text-sm text-[#c42b1c]">
          {error}
        </p>
      ) : null}
    </li>
  );
}

/**
 * A raise campaign's stages (investor raise FR-13): rename, reword, reorder,
 * switch on or off. Stages come from the investor template; none are added
 * here, and triggers are fixed.
 */
export function CampaignStages({ slug, stages }: { slug: string; stages: StageView[] }) {
  const order = useAdminRequest();

  function move(from: number, to: number) {
    const ids = stages.map((s) => s.id);
    const [id] = ids.splice(from, 1);
    ids.splice(to, 0, id);
    void order.send(`/api/admin/campaigns/${slug}/stages/order`, "POST", { ids });
  }

  return (
    <div className="space-y-3">
      {stages.length ? (
        <ol className="space-y-2" aria-label="Stages">
          {stages.map((s, i) => (
            <StageRow
              key={`${s.id}-${s.name}-${s.text}`}
              slug={slug}
              stage={s}
              index={i}
              count={stages.length}
              move={move}
              moving={order.busy}
            />
          ))}
        </ol>
      ) : (
        <p className="text-sm text-fg-mid">No stages yet.</p>
      )}
      {order.error ? (
        <p role="alert" className="text-sm text-[#c42b1c]">
          {order.error}
        </p>
      ) : null}
    </div>
  );
}
