"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import ReCAPTCHA from "react-google-recaptcha";
import { MAX_QUESTION_CHARS } from "./Composer";
import { track } from "@/lib/analytics";
import { markAssistantUsed } from "@/lib/insights/engagement";
import { askInsights, newRequestId } from "@/lib/insights/poll-client";
import type { EntryOption } from "@/lib/insights/questions";
import { ArticleReader } from "./ArticleReader";
import { FloatingButton } from "./FloatingButton";
import { InsightsPanel, shiftArticle } from "./InsightsPanel";
import { MobileSheet } from "./MobileSheet";
import {
  applyEvent,
  failTurn,
  historyFor,
  newAssistantTurn,
  type AssistantTurn,
  type Turn,
} from "./transcript";

/**
 * The assistant: one conversation, wherever it appears.
 *
 * Two contexts. On an article, `slug` names the piece the reader is on and the
 * answer can extend it. On the library page `slug` is null, which the endpoint
 * already accepts: the model routes from the index of every article either way,
 * so a library question reaches the whole library. The only difference is that
 * no article is preloaded.
 *
 * The rail entry point, the desktop panel and the mobile sheet all read the same
 * state from here. **That is why this is a provider rather than a component.** The
 * rail lives inside the article's `<aside>`, which is `hidden lg:block`, and a
 * `display: none` ancestor hides a fixed child too, so the mobile button cannot
 * live there. Two separate components would mean two conversations, two captcha
 * widgets and, before long, two implementations that disagree.
 *
 * **State lives here and nowhere else.** The surfaces are given their data.
 *
 * **The conversation is not persisted.** It lasts as long as the page does. That
 * is a privacy decision as much as a simplicity one: task 022 keeps the question
 * text for 90 days for content-gap analysis, and adding a copy in the reader's own
 * browser would be a second retention decision nobody asked for.
 */

/** Google is fast or Google is broken, and either way it cannot hang the console. */
const CAPTCHA_TIMEOUT_MS = 10_000;

/** How many of an article's questions the entry card shows at once. */
const VISIBLE_QUESTIONS = 3;

/**
 * Which questions to offer.
 *
 * Six are generated per article and three are shown, drawn fresh each time the
 * page loads. Always offering the same three made the entry card read as a fixed
 * menu, and a reader who wanted none of them had nothing to come back to.
 *
 * The first render is deliberately not random. It has to match what the server
 * sent or React will complain, and the panel is hidden at that point anyway, so
 * the swap happens before anyone can see it.
 */
function pickQuestions(all: EntryOption[], shuffled: boolean): EntryOption[] {
  const questions = all.filter((o) => o.kind === "question");
  const rest = all.filter((o) => o.kind !== "question");

  let chosen = questions;
  if (shuffled) {
    chosen = [...questions];
    for (let i = chosen.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [chosen[i], chosen[j]] = [chosen[j], chosen[i]];
    }
  }
  // Summarize stays last, which FR-04 asks for and which is the whole point of
  // the ordering: it is the fallback, not the invitation.
  return [...chosen.slice(0, VISIBLE_QUESTIONS), ...rest];
}

/** Which surface a reader opened. The other one stays hidden and inert. */
export type OpenOn = "panel" | "sheet";

/**
 * Closed by default everywhere since 2026-12-08 (owner: the library and the
 * articles open with the assistant closed). From 2026-12-02 to then it opened
 * itself on desktop. A provider can still pass autoOpen to restore that.
 *
 * With autoOpen, the panel opens itself on wide screens (lg, 1024px and up), where it sits
 * beside the article rather than over it. On phones it stays closed, because
 * there the console is a sheet that covers the article. Closing it holds for
 * the page the reader is on; the next page opens it again. (Until 2026-12-02
 * a close held for the whole visit, which read as "not open by default".)
 */
const DESKTOP_QUERY = "(min-width: 1024px)";

/**
 * A cited passage being read beside the conversation.
 *
 * Everything here comes from the citation itself, which came from the build-time
 * manifest rather than from the model, so the reader's heading is the heading the
 * article actually has.
 */
export type ReaderTarget = {
  slug: string;
  title: string;
  heading: string;
  anchor?: string;
  href: string;
};

/** Where a question came from, which is the interesting half of FR-04. */
/** Where a question came from: an entry card, the reader typing, a follow-up chip, or a link. */
export type QuestionSource = "suggested" | "typed" | "followup" | "link";

type InsightsValue = {
  /** Null on the library page, where there is no article to extend. */
  slug: string | null;
  articleTitle: string;
  /** "Ask about this piece" on an article, something else on the library. */
  eyebrow: string;
  options: EntryOption[];
  turns: Turn[];
  busy: boolean;
  open: boolean;
  openOn: OpenOn;
  /**
   * True when the panel opened itself on page load rather than because the
   * reader asked. A surface must not take focus then: moving the cursor into
   * the console as the page loads would pull the reader away from the article.
   */
  openedByDefault: boolean;
  openConsole: (on: OpenOn) => void;
  close: () => void;
  ask: (question: string, source?: QuestionSource) => void;
  retry: () => void;
  dismissAsk: (id: string) => void;
  answerAsk: (id: string) => void;
  /** So a surface can hand focus back to whatever opened it. */
  registerTrigger: (on: OpenOn, el: HTMLElement | null) => void;
  /** The cited article open beside the console, or null. */
  reader: ReaderTarget | null;
  openReader: (target: ReaderTarget) => void;
  closeReader: () => void;
};

const InsightsContext = createContext<InsightsValue | null>(null);

/**
 * The same value, or null where there is no provider. For a surface that has to
 * work with or without the assistant, such as a link in an article body: where the
 * console is switched off the link is an ordinary link.
 */
export function useInsightsOptional(): InsightsValue | null {
  return useContext(InsightsContext);
}

export function useInsights(): InsightsValue {
  const value = useContext(InsightsContext);
  if (!value) throw new Error("useInsights must be used inside InsightsProvider");
  return value;
}

/**
 * How many page-level providers are mounted. The site-wide one in the root
 * layout (SiteInsights) steps aside while a page has its own, so a reader never
 * sees two tiles. Module state, because the layout and the page are separate
 * trees with no common provider between them.
 */
let pageProviders = 0;
const pageListeners = new Set<() => void>();

function subscribePageProviders(listener: () => void) {
  pageListeners.add(listener);
  return () => {
    pageListeners.delete(listener);
  };
}

function changePageProviders(by: number) {
  pageProviders += by;
  for (const listener of pageListeners) listener();
}

/** The number of page-level providers mounted now; 0 on the server. */
export function usePageInsightsCount(): number {
  return useSyncExternalStore(
    subscribePageProviders,
    () => pageProviders,
    () => 0,
  );
}

export function InsightsProvider({
  slug,
  articleTitle,
  options,
  recaptchaSiteKey,
  surface = "library",
  autoOpen = false,
  siteWide = false,
  children,
}: {
  slug: string | null;
  articleTitle: string;
  options: EntryOption[];
  recaptchaSiteKey: string;
  /**
   * Which page hosts it when there is no article (`slug` null): the library,
   * or the Platform and Managed Operations pages (owner, 2026-12-03). Names
   * the console and tags the analytics events.
   */
  surface?: "library" | "platform" | "services" | "site";
  /**
   * Whether the panel opens itself on desktop. False by default (owner,
   * 2026-12-08): the reader opens it from the Ask tile.
   */
  autoOpen?: boolean;
  /**
   * The one in the root layout, for pages without their own (owner,
   * 2026-12-03: Ask Spaarke on every page). It does not count itself as a page
   * provider, and it loads the robot check only once the reader opens it, so a
   * page nobody asks from does not pay for the script.
   */
  siteWide?: boolean;
  children: ReactNode;
}) {
  // Layout effect, so a page provider registers before the browser paints and
  // the site-wide tile never shows for a frame beside this one.
  useLayoutEffect(() => {
    if (siteWide) return;
    changePageProviders(1);
    return () => changePageProviders(-1);
  }, [siteWide]);
  const [everOpened, setEverOpened] = useState(!siteWide);

  const [turns, setTurns] = useState<Turn[]>([]);
  // Closed on the server and on the first client render, so the markup matches;
  // the effect below opens it on a wide screen before the reader can act.
  const [open, setOpen] = useState(false);
  const [openOn, setOpenOn] = useState<OpenOn>("panel");
  const [openedByDefault, setOpenedByDefault] = useState(false);

  useEffect(() => {
    if (!autoOpen || !window.matchMedia(DESKTOP_QUERY).matches) return;
    setOpenOn("panel");
    setOpen(true);
    setOpenedByDefault(true);
    // On mount only: the page decides once whether it opens itself.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [reader, setReader] = useState<ReaderTarget | null>(null);

  // Chosen once per page load and then held, so the card does not reshuffle
  // itself under a reader who was part way through reading it.
  const [shown, setShown] = useState<EntryOption[]>(() => pickQuestions(options, false));
  useEffect(() => setShown(pickQuestions(options, true)), [options]);

  // A mirror of the state, because a turn needs the history as it stood before it
  // and reading that out of a functional update would be a side effect in a
  // reducer, which React is entitled to run twice.
  const turnsRef = useRef<Turn[]>([]);
  const commit = useCallback((next: Turn[]) => {
    turnsRef.current = next;
    setTurns(next);
  }, []);

  const sessionRef = useRef<string | null>(null);
  const captchaRef = useRef<ReCAPTCHA>(null);
  const triggers = useRef<Record<OpenOn, HTMLElement | null>>({ panel: null, sheet: null });
  const seq = useRef(0);

  const busy = turns.some(
    (t) => t.role === "assistant" && (t.status === "waiting" || t.status === "streaming"),
  );

  useEffect(() => shiftArticle(open && openOn === "panel"), [open, openOn]);

  const registerTrigger = useCallback((on: OpenOn, el: HTMLElement | null) => {
    triggers.current[on] = el;
  }, []);

  const openConsole = useCallback(
    (on: OpenOn) => {
      setOpenOn(on);
      setOpen(true);
      setEverOpened(true);
      setOpenedByDefault(false);
      // Marked here rather than on the first question, because opening the console
      // is already a reader choosing it over the article. The engagement
      // comparison asks whether that choice costs the article, so the flag has to
      // be set by the choice and not by what follows it.
      markAssistantUsed();
      track("Assistant Opened", { article_slug: slug ?? surface, surface: on });
    },
    [slug, surface],
  );

  const close = useCallback(() => {
    setOpen(false);
    setReader(null);
    setOpenedByDefault(false);
    triggers.current[openOn]?.focus();
  }, [openOn]);

  const openReader = useCallback((target: ReaderTarget) => {
    setReader(target);
    markAssistantUsed();
  }, []);

  const closeReader = useCallback(() => setReader(null), []);

  const updateAssistant = useCallback(
    (id: string, fn: (turn: AssistantTurn) => AssistantTurn) => {
      commit(turnsRef.current.map((t) => (t.role === "assistant" && t.id === id ? fn(t) : t)));
    },
    [commit],
  );

  /**
   * Runs one turn.
   *
   * `base` is the conversation the question is being asked into, which matters for
   * a retry: the failed pair is dropped and the same question is asked again with
   * the history it originally had, rather than with itself in it.
   */
  const runTurn = useCallback(
    async (question: string, base: Turn[]) => {
      sessionRef.current ??= newRequestId();
      seq.current += 1;
      const id = `a${seq.current}`;
      const history = historyFor(base);

      commit([
        ...base,
        { role: "reader", id: `q${seq.current}`, text: question },
        newAssistantTurn(id),
      ]);

      // The captcha runs on the first question of a session. A later turn is not
      // re-checked, because the endpoint remembers that the session passed.
      //
      // When it cannot finish, the question goes ahead without a token. The
      // endpoint answers it from a small allowance for unverified browsers
      // (src/lib/insights/guard.ts), so a reader whose phone or network stopped
      // the check still gets an answer, and is never told about a robot check
      // they cannot see.
      let captchaToken = "";
      if (history.length === 0 && recaptchaSiteKey && captchaRef.current) {
        try {
          captchaRef.current.reset();
          const token = await Promise.race([
            captchaRef.current.executeAsync(),
            new Promise<never>((_, reject) =>
              setTimeout(() => reject(new Error("CAPTCHA_TIMEOUT")), CAPTCHA_TIMEOUT_MS),
            ),
          ]);
          captchaToken = token ?? "";
        } catch {
          captchaToken = "";
          // Reported under the existing goal, so it shows without a new one in
          // Plausible. Not shown to the reader: the question still goes ahead.
          track("Assistant Error", { article_slug: slug ?? surface, code: "CAPTCHA_SKIPPED" });
        }
      }

      let provenance = "none";
      let citations = 0;
      let askedBack = false;

      const outcome = await askInsights({
        question,
        articleSlug: slug,
        history,
        sessionId: sessionRef.current,
        captchaToken,
        onEvent: (event) => {
          if (event.type === "provenance") provenance = event.value;
          if (event.type === "citation") citations += 1;
          if (event.type === "question") askedBack = true;
          updateAssistant(id, (t) => applyEvent(t, event));
        },
      });

      if (outcome.status === "error") {
        updateAssistant(id, (t) => failTurn(t, outcome.code, outcome.message));
        track("Assistant Error", { article_slug: slug ?? surface, code: outcome.code });
        return;
      }

      // Provenance is the property worth having. A run of answers labeled general
      // on one article is a subject the library does not cover, which makes this
      // the brief for the next piece as much as a health check.
      track("Assistant Answer", {
        article_slug: slug ?? surface,
        provenance,
        citations,
        asked_back: askedBack,
        closed_early: outcome.status === "answered-without-close",
      });

      // Prose reached the reader and the POST never landed, which is a proxy
      // killing the connection. The answer on screen is real, so it is kept and
      // marked done rather than replaced with a failure the reader can see is
      // wrong.
      updateAssistant(id, (t) => (t.status === "done" ? t : { ...t, status: "done" }));
    },
    [commit, recaptchaSiteKey, slug, surface, updateAssistant],
  );

  const ask = useCallback(
    (question: string, source: QuestionSource = "typed") => {
      if (busy) return;
      markAssistantUsed();
      track("Assistant Question", {
        article_slug: slug ?? surface,
        source,
        turn: turnsRef.current.filter((t) => t.role === "reader").length + 1,
      });
      void runTurn(question, turnsRef.current);
    },
    [busy, runTurn, slug, surface],
  );

  /**
   * A question that arrived on the link (`?ask=`, from /ask/library). Asked once,
   * with the console open on whichever surface fits the screen, and then taken
   * off the address so a reload or a shared copy of the URL does not ask it
   * again. The captcha still gates it like any first question.
   */
  const linkHandled = useRef(false);
  useEffect(() => {
    if (linkHandled.current) return;
    linkHandled.current = true;
    const params = new URLSearchParams(window.location.search);
    const question = params.get("ask")?.trim().slice(0, MAX_QUESTION_CHARS);
    if (!question) return;
    params.delete("ask");
    const rest = params.toString();
    window.history.replaceState(
      window.history.state,
      "",
      `${window.location.pathname}${rest ? `?${rest}` : ""}${window.location.hash}`,
    );
    openConsole(window.matchMedia(DESKTOP_QUERY).matches ? "panel" : "sheet");
    ask(question, "link");
  }, [ask, openConsole]);

  const retry = useCallback(() => {
    const current = turnsRef.current;
    // The last two turns are the question and its failed answer. Both come off,
    // and the question goes back in.
    const last = current[current.length - 1];
    const question = current[current.length - 2];
    if (!last || last.role !== "assistant" || !question || question.role !== "reader") return;
    void runTurn(question.text, current.slice(0, -2));
  }, [runTurn]);

  const dismissAsk = useCallback(
    (id: string) => updateAssistant(id, (t) => ({ ...t, askDismissed: true })),
    [updateAssistant],
  );

  const answerAsk = useCallback(
    (id: string) => {
      updateAssistant(id, (t) => ({ ...t, askDismissed: true }));
      // The reader types the answer, so the only job here is to put the cursor
      // where they can. Both surfaces label their field the same way, and only one
      // of them is ever on screen.
      const fields = document.querySelectorAll<HTMLTextAreaElement>("textarea[data-insights-question]");
      for (const field of fields) {
        if (field.offsetParent !== null) {
          field.focus();
          return;
        }
      }
    },
    [updateAssistant],
  );

  const value = useMemo<InsightsValue>(
    () => ({
      slug,
      articleTitle,
      eyebrow: slug !== null ? "Ask about this piece" : surface === "library" ? "Ask Articles" : "Ask Spaarke",
      options: shown,
      turns,
      busy,
      open,
      openOn,
      openedByDefault,
      openConsole,
      close,
      ask,
      retry,
      dismissAsk,
      answerAsk,
      registerTrigger,
      reader,
      openReader,
      closeReader,
    }),
    [
      answerAsk,
      articleTitle,
      ask,
      busy,
      close,
      closeReader,
      dismissAsk,
      open,
      openConsole,
      openOn,
      openedByDefault,
      openReader,
      reader,
      shown,
      registerTrigger,
      retry,
      slug,
      surface,
      turns,
    ],
  );

  return (
    <InsightsContext.Provider value={value}>
      {children}
      <InsightsPanel />
      <ArticleReader />
      <FloatingButton />
      <MobileSheet />
      {recaptchaSiteKey && everOpened && (
        <ReCAPTCHA ref={captchaRef} sitekey={recaptchaSiteKey} size="invisible" />
      )}
    </InsightsContext.Provider>
  );
}
