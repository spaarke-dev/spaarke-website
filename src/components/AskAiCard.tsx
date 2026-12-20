"use client";

import { useId, useState, useSyncExternalStore } from "react";
import { AiIcon } from "@/components/AiIcon";
import { useInsightsOptional } from "@/components/ArticleInsights/InsightsProvider";
import {
  ASK_PROVIDERS,
  ASK_PROVIDER_LABEL,
  askLink,
  askPrompt,
  isBriefKey,
  libraryLink,
  type AskProvider,
} from "@/lib/ask-ai";

type Props = {
  /** Where the card sits, recorded with each click (for example "article" or "ask-page"). */
  src: string;
  /** "rail" is the compact article-rail version; "page" is the larger standalone card. */
  variant?: "rail" | "page";
  /** Which assistants to offer; all three by default. */
  providers?: readonly AskProvider[];
  /** The heading; "Learn more about Spaarke" by default. */
  title?: string;
  /**
   * Also offer the on-site assistant, which answers from the articles with
   * citations. On by default for the page card; the article rail leaves it off,
   * because the assistant is already open beside the article.
   */
  library?: boolean;
};

/**
 * "Learn more about Spaarke". Ask Spaarke comes first: the Spaarke mark beside
 * the heading opens the on-site assistant (owner, 2026-12-20: readers did not
 * notice Spaarke has its own). Then three links that open Claude, ChatGPT or Gemini
 * with a prompt pointing at /llms-full.txt, or at a private brief when the page
 * was opened from a link carrying one (`?k=`, from an investor email).
 *
 * Clicking also copies the prompt, because not every provider fills it in from
 * the link (see src/lib/ask-ai.ts). The note under the buttons tells the reader
 * it is on their clipboard.
 */
const noSubscribe = () => () => {};
const DESKTOP_QUERY = "(min-width: 1024px)";

export function AskAiCard({
  src,
  variant = "rail",
  providers = ASK_PROVIDERS,
  title = "Learn more about Spaarke",
  library,
}: Props) {
  const [copied, setCopied] = useState<AskProvider | null>(null);
  const insights = useInsightsOptional();
  // A page may carry the card twice (one per breakpoint), so the ID is unique per instance.
  const headingId = `ask-ai-heading-${useId()}`;
  // The page is static, so the key is read from the address in the browser
  // (empty during prerender).
  const search = useSyncExternalStore(noSubscribe, () => window.location.search, () => "");
  const k = new URLSearchParams(search).get("k");
  const briefKey = isBriefKey(k) ? k : undefined;

  const onClick = async (provider: AskProvider) => {
    try {
      await navigator.clipboard.writeText(askPrompt(briefKey));
      setCopied(provider);
    } catch {
      // Clipboard unavailable: the link still opens the provider.
    }
  };

  const page = variant === "page";
  // A private brief is for the reader's own assistant only: the library does not hold it.
  const showLibrary = (library ?? page) && !briefKey;

  return (
    <section aria-labelledby={headingId}>
      <h2
        id={headingId}
        className={
          "flex items-center gap-2 " +
          (page
            ? "text-fg font-display text-2xl font-medium tracking-tight"
            : "text-fg-low font-mono text-[11px] font-medium uppercase tracking-[0.18em]")
        }
      >
        {briefKey ? (
          title
        ) : insights ? (
          <button
            type="button"
            onClick={() => insights.openConsole(window.matchMedia(DESKTOP_QUERY).matches ? "panel" : "sheet")}
            className={askSpaarkeClass}
            aria-label={`Ask Spaarke: ${title}`}
          >
            <AiIcon size={page ? "md" : "sm"} />
            <span>{title}</span>
          </button>
        ) : (
          <a href={libraryLink(src)} className={askSpaarkeClass} aria-label={`Ask Spaarke: ${title}`}>
            <AiIcon size={page ? "md" : "sm"} />
            <span>{title}</span>
          </a>
        )}
      </h2>
      <p className={page ? "text-fg-mid mt-3 text-base leading-relaxed" : "text-fg-mid mt-3 text-[13px] leading-snug"}>
        {briefKey
          ? "One click briefs your AI assistant on Spaarke. Then ask it anything."
          : page
            ? "Start with Ask Spaarke, our own assistant. Ask about the platform, our services, or anything in our articles."
            : "Ask Spaarke about this article or anything in our library. Click the Spaarke logo to start."}
      </p>
      {showLibrary && (
        <a
          href={libraryLink(src)}
          className={
            "bg-cta-blue hover:bg-cta-blue/90 focus-visible:ring-spaarke-blue group flex items-center justify-between gap-4 rounded-md text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 " +
            (page ? "mt-6 px-5 py-4" : "mt-3 px-3 py-2.5")
          }
        >
          <span>
            <span className={"block font-medium " + (page ? "text-base" : "text-[13px]")}>
              Ask Spaarke
            </span>
            <span className={"block text-white/80 " + (page ? "mt-0.5 text-sm" : "text-[12px]")}>
              Answers from our articles, with sources, right here.
            </span>
          </span>
          <svg className="h-4 w-4 shrink-0 transition-transform group-hover:translate-x-0.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14M13 6l6 6-6 6" />
          </svg>
        </a>
      )}
      {!briefKey && (
        <p className={"text-fg-low " + (page ? "mt-6 text-sm" : "mt-4 text-[12px]")}>
          Or ask your own AI assistant about Spaarke:
        </p>
      )}
      <div
        className={
          (!briefKey ? (page ? "mt-3 " : "mt-2 ") : page ? "mt-6 " : "mt-3 ") +
          (page ? "flex flex-wrap gap-3" : "flex flex-col gap-2")
        }
      >
        {providers.map((p) => (
          <a
            key={p}
            href={askLink(p, src, briefKey)}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => void onClick(p)}
            className={
              "border-line-strong hover:border-fg text-fg focus-visible:ring-spaarke-blue inline-flex items-center justify-between gap-3 rounded-md border font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 " +
              (page ? "px-4 py-2.5 text-sm" : "px-3 py-2 text-[13px]")
            }
          >
            <span>Ask {ASK_PROVIDER_LABEL[p]}</span>
            <svg className="h-3.5 w-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M7 17 17 7M9 7h8v8" />
            </svg>
          </a>
        ))}
      </div>
      <p className="text-fg-low mt-3 text-[12px] leading-snug" aria-live="polite">
        {copied
          ? `Prompt copied. If ${ASK_PROVIDER_LABEL[copied]} opens without it, paste it in.`
          : "Clicking also copies the prompt, in case your assistant opens empty."}
      </p>
    </section>
  );
}

const askSpaarkeClass =
  "focus-visible:ring-spaarke-blue -m-1 inline-flex items-center gap-2.5 rounded-lg p-1 text-left transition-opacity hover:opacity-80 focus-visible:outline-none focus-visible:ring-2";
