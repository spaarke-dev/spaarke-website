"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { viewOfPath } from "@/lib/engagement/view-context";
import { useViewDetail } from "@/components/engagement/view-detail";
import { investorCall } from "./client";
import { AiIcon } from "./AiPane";
import { ScenarioCard, type ScenarioCardData } from "./ScenarioCard";

type Part = { type: "text"; text: string; general: boolean } | { type: "citation"; citation: { title: string; heading: string; href: string } };

type Answer = { provenance: string; parts: Part[]; cards?: ScenarioCardData[]; next: string[]; ask: string | null; raw: string };
type Turn = { question: string; answer?: Answer; error?: string };

function AnswerView({ a, onAsk }: { a: Answer; onAsk: (q: string) => void }) {
  return (
    <div>
      <div className="text-[15px] leading-relaxed whitespace-pre-line">
        {a.parts.map((p, i) =>
          p.type === "text" ? (
            <span key={i} className={p.general ? "text-fg-mid" : undefined}>
              {p.text}
            </span>
          ) : p.citation.href.startsWith("/investor") ? (
            // A place in the workspace (EM FR-28): opened in place, so the conversation stays.
            <Link
              key={i}
              href={p.citation.href}
              className="border-line text-cta-blue mx-0.5 inline-flex items-center rounded-full border bg-white px-2 py-0.5 align-baseline text-xs font-medium no-underline hover:border-[#4060DC]"
            >
              {p.citation.heading ? `${p.citation.title}: ${p.citation.heading}` : p.citation.title}
            </Link>
          ) : (
            <a
              key={i}
              href={p.citation.href}
              target="_blank"
              rel="noopener noreferrer"
              className="border-line text-cta-blue mx-0.5 inline-flex items-center rounded-full border bg-white px-2 py-0.5 align-baseline text-xs font-medium no-underline hover:border-[#4060DC]"
            >
              {p.citation.heading ? `${p.citation.title}: ${p.citation.heading}` : p.citation.title}
            </a>
          ),
        )}
      </div>
      {a.cards?.map((c, i) => <ScenarioCard key={i} card={c} />)}
      {a.provenance === "contact" && (
        <Link href="/investor/meet" className="mt-3 inline-flex min-h-11 items-center rounded-full bg-[#4060DC] px-5 text-sm font-medium text-white">
          Book a call with Ralph
        </Link>
      )}
      {a.ask && <p className="text-fg mt-3 text-[15px] font-medium">{a.ask}</p>}
      {a.next.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {a.next.map((q) => (
            <button key={q} type="button" onClick={() => onAsk(q)} className="border-line rounded-full border bg-white px-3 py-1.5 text-left text-sm hover:border-[#4060DC]">
              {q}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * "Ask about Spaarke" (investor raise FR-17, FR-18): the investor assistant
 * on the page, with the material's suggested questions. The line saying the
 * conversation is shared with Spaarke is above the input from the start.
 *
 * It knows the view (Engagement Method FR-28): each question carries the
 * view, and the slide or lab view, as `context`; the server keeps it only if
 * the participant may see that view. The view's own questions come first.
 */
export function ChatPanel({
  questions: general,
  questionsByView = {},
  variant = "card",
}: {
  questions: string[];
  questionsByView?: Record<string, string[]>;
  variant?: "card" | "pane";
}) {
  const id = useId();
  const view = viewOfPath(usePathname() ?? "");
  const detail = useViewDetail();
  const questions = [...new Set([...(view ? (questionsByView[view] ?? []) : []), ...general])].slice(0, 5);
  const pane = variant === "pane";
  const scrollRef = useRef<HTMLDivElement>(null);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!turns.length) return;
    // In the pane only its own list scrolls; the page stays where the reader left it.
    const box = scrollRef.current;
    if (pane && box) box.scrollTo({ top: box.scrollHeight, behavior: "smooth" });
    else endRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [turns, pane]);

  async function ask(question: string) {
    const q = question.trim();
    if (!q || busy) return;
    const history = turns.flatMap((t) =>
      t.answer ? [{ role: "user" as const, content: t.question }, { role: "assistant" as const, content: t.answer.raw }] : [],
    );
    setTurns((ts) => [...ts, { question: q }]);
    setText("");
    setBusy(true);
    const lab = view === "lab";
    const context = view
      ? {
          view,
          ...(view === "thesis" && detail.slide ? { slide: detail.slide } : {}),
          ...(lab && detail.labView ? { labView: detail.labView } : {}),
          // The lab's report, exhibit and scenario bar selections (ids only, BP-03 task 034).
          ...(lab && detail.report ? { report: detail.report } : {}),
          ...(lab && detail.exhibit ? { exhibit: detail.exhibit } : {}),
          ...(lab && detail.selection ? { selection: detail.selection } : {}),
        }
      : undefined;
    const r = await investorCall<Answer>("/api/investor/chat", { body: { question: q, history, context } });
    setBusy(false);
    setTurns((ts) => ts.map((t, i) => (i === ts.length - 1 ? (r.ok ? { ...t, answer: r } : { ...t, error: r.error }) : t)));
  }

  const about = "Answers from the material on this page and Spaarke’s published articles, with sources.";
  return (
    <div className={pane ? "flex min-h-0 flex-1 flex-col" : "border-line mt-6 rounded-2xl border bg-white p-5 sm:p-7"}>
      {!pane && (
        <div className="flex items-center gap-3">
          <AiIcon />
          <div>
            <p className="text-[15px] font-semibold">Spaarke&rsquo;s AI assistant</p>
            <p className="text-fg-mid text-sm">{about}</p>
          </div>
        </div>
      )}
      <div ref={scrollRef} className={pane ? "min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pt-4 pb-2" : undefined}>
        {pane && <p className="text-fg-mid text-sm">{about}</p>}

      {turns.length === 0 && questions.length > 0 && (
        <div className={pane ? "mt-4 flex flex-col items-start gap-2" : "mt-5 flex flex-wrap gap-2"}>
          {questions.map((q) => (
            <button key={q} type="button" onClick={() => ask(q)} className="border-line rounded-full border bg-[#f6f6f4] px-3.5 py-2 text-left text-sm hover:border-[#4060DC]">
              {q}
            </button>
          ))}
        </div>
      )}

      {turns.length > 0 && (
        <ol className="mt-6 flex flex-col gap-6" aria-live="polite">
          {turns.map((t, i) => (
            <li key={i}>
              <p className="ml-auto w-fit max-w-[85%] rounded-2xl bg-[#f0f0ec] px-4 py-2.5 text-[15px]">{t.question}</p>
              <div className="mt-3">
                {t.answer ? (
                  <AnswerView a={t.answer} onAsk={ask} />
                ) : t.error ? (
                  <p role="alert" className="text-sm text-[#b42318]">
                    {t.error}
                  </p>
                ) : (
                  <p className="text-fg-mid text-sm">Reading the material…</p>
                )}
              </div>
            </li>
          ))}
        </ol>
      )}
        <div ref={endRef} />
      </div>

      <form
        className={pane ? "border-line border-t px-5 pt-3 pb-4" : "mt-6"}
        onSubmit={(e) => {
          e.preventDefault();
          void ask(text);
        }}
      >
        <p id={`${id}-note`} className={pane ? "text-fg-low mb-2 text-[13px]" : "text-fg-mid mb-2 text-sm"}>
          Your conversation is shared with Spaarke so we can respond to your questions and improve your investor experience.
        </p>
        <label htmlFor={`${id}-q`} className="sr-only">
          Your question
        </label>
        <div className="flex gap-2">
          <textarea
            id={`${id}-q`}
            value={text}
            rows={2}
            maxLength={1000}
            aria-describedby={`${id}-note`}
            placeholder="Ask about the company, the product or the round"
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void ask(text);
              }
            }}
            className="border-line-strong min-h-12 flex-1 resize-y rounded-xl border bg-white px-3 py-2.5 text-[15px]"
          />
          <button type="submit" disabled={busy || !text.trim()} className="bg-fg inline-flex min-h-12 items-center self-end rounded-full px-5 text-sm font-medium text-white disabled:opacity-40">
            Ask
          </button>
        </div>
      </form>
    </div>
  );
}
