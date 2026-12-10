"use client";

import { useState } from "react";

/**
 * "Use Spaarke in your own AI": the connector URL for the public MCP server at
 * /mcp, with a copy button and the steps for Claude and ChatGPT.
 *
 * The prompt links in AskAiCard brief an assistant once, from a text file. A
 * connector gives it tools to search and read the articles whenever a question
 * needs them, so it sits beside the links rather than replacing them. Setup
 * steps follow each vendor's settings as of December 2026 and are the part of
 * this page most likely to drift; see projects/article-insights-assistant/notes/mcp-connector.md.
 */
export function McpConnectorCard({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      // Clipboard unavailable: the URL is on screen and selectable.
    }
  };

  return (
    <section aria-labelledby="connector-heading">
      <h2 id="connector-heading" className="text-fg font-display text-2xl font-medium tracking-tight">
        Use Spaarke in your own AI
      </h2>
      <p className="text-fg-mid mt-3 text-base leading-relaxed">
        Add Spaarke as a connector and your assistant can search and read our published articles whenever a question
        calls for them, and link you to the passages it used. It is free and read-only, with no sign-in.
      </p>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <code className="border-line bg-surface-2 text-fg rounded-md border px-3 py-2 font-mono text-sm select-all">
          {url}
        </code>
        <button
          type="button"
          onClick={() => void copy()}
          className="border-line-strong hover:border-fg text-fg focus-visible:ring-spaarke-blue inline-flex items-center rounded-md border px-4 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2"
        >
          {copied ? "Copied" : "Copy URL"}
        </button>
        <span className="sr-only" aria-live="polite">
          {copied ? "Connector URL copied" : ""}
        </span>
      </div>

      <ConnectorSteps name="Spaarke" />
    </section>
  );
}

/**
 * The setup steps for Claude and ChatGPT, shared with the investor page's
 * personal connector (investor raise FR-21) so the two never drift apart.
 */
export function ConnectorSteps({ name, className = "mt-8" }: { name: string; className?: string }) {
  return (
    <div className={`${className} grid gap-6 md:grid-cols-2`}>
      <div>
        <h3 className="text-fg text-base font-semibold">Claude</h3>
        <ol className="text-fg-mid mt-2 list-decimal space-y-1.5 pl-5 text-sm leading-relaxed">
          <li>Open Plugins in the sidebar, then select Add and Add custom connector.</li>
          <li>Name it {name}, paste the URL, and select Continue.</li>
          <li>Leave No sign-in selected and select Add.</li>
          <li>Start a chat and ask your question. If {name} is not used, turn it on from the + menu.</li>
        </ol>
        <p className="text-fg-low mt-2 text-[12px] leading-snug">
          On Team and Enterprise plans, an owner adds the connector for the organization first.
        </p>
      </div>
      <div>
        <h3 className="text-fg text-base font-semibold">ChatGPT</h3>
        <ol className="text-fg-mid mt-2 list-decimal space-y-1.5 pl-5 text-sm leading-relaxed">
          <li>Open Settings, then Apps &amp; Connectors.</li>
          <li>Under Advanced settings, turn on Developer mode.</li>
          <li>Select Create, name it {name}, paste the URL, and choose No authentication.</li>
          <li>In a chat, add {name} from the tools menu and ask your question.</li>
        </ol>
        <p className="text-fg-low mt-2 text-[12px] leading-snug">
          Developer mode depends on your ChatGPT plan, and workspace admins can restrict it.
        </p>
      </div>
    </div>
  );
}
