"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { LIBRARY_QUESTIONS } from "@/lib/ask-ai";
import { buildEmailFooter, cleanSrc, FOOTER_QUESTION_MAX_CHARS } from "@/lib/email-footer";
import { BUTTON, FIELD, QUIET } from "@/components/admin/useAdminRequest";

type CopyKind = "outlook" | "html" | "text";

const COPIED: Record<CopyKind, string> = {
  outlook: "Copied. Paste it into Outlook.",
  html: "Copied the HTML source.",
  text: "Copied the plain text.",
};

/**
 * The older way to copy, for a browser that refuses the clipboard API: select
 * the content on the page and run the copy command. Selecting rendered HTML
 * puts the rich form on the clipboard, which is what Outlook pastes.
 */
function legacyCopy(kind: CopyKind, footer: { html: string; text: string }): boolean {
  const holder = document.createElement(kind === "outlook" ? "div" : "textarea");
  holder.setAttribute("aria-hidden", "true");
  Object.assign(holder.style, { position: "fixed", left: "-10000px", top: "0", background: "#ffffff" });
  if (holder instanceof HTMLTextAreaElement) holder.value = kind === "text" ? footer.text : footer.html;
  else holder.innerHTML = footer.html;
  document.body.append(holder);
  const selection = window.getSelection();
  try {
    if (holder instanceof HTMLTextAreaElement) holder.select();
    else {
      const range = document.createRange();
      range.selectNodeContents(holder);
      selection?.removeAllRanges();
      selection?.addRange(range);
    }
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    selection?.removeAllRanges();
    holder.remove();
  }
}

/**
 * The footer preview and copy buttons. The preview sits in an iframe so the
 * admin page's own styles cannot change it: what shows here is the HTML alone,
 * close to what a mail client gets.
 */
export function EmailFooterBuilder({ site }: { site: string }) {
  const [src, setSrc] = useState("email");
  const [questions, setQuestions] = useState<string[]>([...LIBRARY_QUESTIONS]);
  const [status, setStatus] = useState<string | null>(null);
  const [height, setHeight] = useState(460);
  const frame = useRef<HTMLIFrameElement>(null);

  const footer = useMemo(() => buildEmailFooter({ site, src, questions }), [site, src, questions]);
  const counted = cleanSrc(src);
  const doc = `<!doctype html><html><head><meta charset="utf-8"><base target="_blank"></head><body style="margin:16px;background:#ffffff;">${footer.html}</body></html>`;

  // Fit the frame to the footer. The first load can finish before React has
  // attached onLoad, so the effect measures again after every change.
  function measure() {
    const root = frame.current?.contentDocument?.documentElement;
    if (root) setHeight(root.scrollHeight + 4);
  }
  useEffect(() => {
    const id = window.setTimeout(measure, 60);
    return () => window.clearTimeout(id);
  }, [doc]);

  async function copy(kind: CopyKind) {
    setStatus(null);
    try {
      if (kind === "outlook" && typeof ClipboardItem !== "undefined") {
        // Both forms: Outlook and Gmail paste the HTML, a plain-text field gets the text.
        await navigator.clipboard.write([
          new ClipboardItem({
            "text/html": new Blob([footer.html], { type: "text/html" }),
            "text/plain": new Blob([footer.text], { type: "text/plain" }),
          }),
        ]);
      } else {
        await navigator.clipboard.writeText(kind === "text" ? footer.text : footer.html);
      }
      setStatus(COPIED[kind]);
    } catch {
      setStatus(
        legacyCopy(kind, footer)
          ? COPIED[kind]
          : "The browser did not allow copying. Select the preview, copy it, and paste it instead.",
      );
    }
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
      <form className="space-y-5" onSubmit={(e) => e.preventDefault()} aria-label="Footer options">
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Code or place</span>
          <input
            value={src}
            onChange={(e) => setSrc(e.target.value)}
            maxLength={32}
            autoComplete="off"
            spellCheck={false}
            className={`${FIELD} font-mono`}
          />
          <span className="text-xs text-fg-mid">
            Leave it as <code>email</code> for your signature. Enter a campaign member&apos;s code to count their clicks
            against them. The links carry <code>{counted}</code>.
          </span>
        </label>

        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">Questions in the library card</legend>
          <p className="text-xs text-fg-mid">Each one opens spaarke.com with the question already being answered. Clear one to leave it out.</p>
          {questions.map((q, i) => (
            <input
              key={i}
              value={q}
              aria-label={`Question ${i + 1}`}
              maxLength={FOOTER_QUESTION_MAX_CHARS}
              onChange={(e) => setQuestions((prev) => prev.map((p, j) => (j === i ? e.target.value : p)))}
              className={FIELD}
            />
          ))}
          <button type="button" className={`${QUIET} h-8 px-2 text-xs`} onClick={() => setQuestions([...LIBRARY_QUESTIONS])}>
            Reset the questions
          </button>
        </fieldset>

        <div className="space-y-2">
          <div className="flex flex-wrap gap-2">
            <button type="button" className={BUTTON} onClick={() => void copy("outlook")}>
              Copy for Outlook
            </button>
            <button type="button" className={QUIET} onClick={() => void copy("html")}>
              Copy HTML
            </button>
            <button type="button" className={QUIET} onClick={() => void copy("text")}>
              Copy plain text
            </button>
          </div>
          <p role="status" className="min-h-5 text-sm text-fg-mid">
            {status}
          </p>
        </div>

        <div className="space-y-1 text-xs text-fg-mid">
          <p className="font-medium text-fg">Where to paste it</p>
          <p>
            As a signature: in Outlook, open Settings, then Signatures, and paste below your name. In a single email, paste it
            under your sign-off.
          </p>
          <p>Send yourself a test first: some mail clients round the corners and some do not, and both are fine.</p>
        </div>
      </form>

      <div className="min-w-0">
        <p className="mb-2 text-sm font-medium">Preview</p>
        <iframe
          ref={frame}
          title="Footer preview"
          srcDoc={doc}
          sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox"
          className="w-full rounded-lg border border-line bg-white"
          style={{ height }}
          onLoad={measure}
        />
      </div>
    </div>
  );
}
