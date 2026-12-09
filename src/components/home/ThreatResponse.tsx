import { Eyebrow, Heading } from "@/components/primitives";
import { threatResponse, type Response, type Threat } from "@/content/home/r2";
import { ResponseVisualFor } from "./ResponseVisuals";

/**
 * Threat and response (owner, 2026-12-08): the law firm view of "What is
 * Spaarke". Desktop: the title across the top, the three threats on the left, Spaarke's
 * response to each on the right, every response on the row of its threat.
 * Phones: the threats, then the responses, in reading order.
 */

const MONO = "font-mono-display text-[12px] uppercase tracking-[0.16em]";

function ThreatCard({ t }: { t: Threat }) {
  return (
    <article className="border-line-strong flex h-full flex-col rounded-2xl border bg-[#fbfbfa] p-6">
      <span
        className={`${MONO} self-start rounded-md bg-[#FFC56B] px-2.5 py-1 font-semibold text-[#1a1a1a]`}
      >
        {t.label}
      </span>
      <h3 className="font-display mt-4 text-[22px] leading-snug tracking-[-0.01em]">
        <span className="text-fg block font-semibold">{t.kicker}</span>
        <span className="text-fg-mid block font-medium">{t.title}</span>
      </h3>
      <hr className="border-line-strong my-5" />
      <p className="font-display text-[44px] font-medium leading-none tracking-[-0.02em] text-[#3d63c4]">
        {t.stat}
      </p>
      <p className="text-fg-mid mt-3 text-[16px] leading-relaxed">{t.detail}</p>
      <div className="mt-auto flex justify-end pt-5">
        <span className="text-fg-low text-[12px]">
          {t.sources.map((s, i) => (
            <span key={s.label}>
              {i > 0 ? "; " : ""}
              {s.url ? (
                <a
                  href={s.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-fg underline underline-offset-2"
                >
                  {s.label}
                </a>
              ) : (
                s.label
              )}
            </span>
          ))}
        </span>
      </div>
    </article>
  );
}

function ResponseCard({ r }: { r: Response }) {
  return (
    <article className="flex h-full flex-col rounded-2xl border border-[rgba(80,120,220,0.35)] bg-[#edf1fb] p-6">
      <span
        className={`${MONO} self-start rounded-md bg-[#5078DC] px-2.5 py-1 font-semibold text-white`}
      >
        {r.label}
      </span>
      <h3 className="font-display mt-4 text-[22px] leading-snug tracking-[-0.01em]">
        <span className="block font-semibold text-[#2f55b8]">{r.kicker}</span>
        <span className="text-fg-mid block font-medium">{r.title}</span>
      </h3>
      <p className="text-fg-mid mt-3 text-[16px] leading-relaxed">{r.body}</p>
      <div className="mt-5 rounded-xl bg-white p-5 sm:p-6">
        <ResponseVisualFor visual={r.visual} />
      </div>
      <a
        href={r.link.href}
        className="group mt-auto inline-flex min-h-11 items-center gap-2 pt-5 text-[15px] font-medium text-[#3d63c4] hover:underline"
      >
        {r.link.label}
        <span
          aria-hidden="true"
          className="motion-safe:transition-transform motion-safe:group-hover:translate-x-1"
        >
          →
        </span>
      </a>
    </article>
  );
}

export function ThreatResponse() {
  const { eyebrow, title, intro, threats, responses } = threatResponse;
  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:gap-x-8">
      <div className="mb-4 lg:col-span-2 lg:row-start-1">
        <Eyebrow>{eyebrow}</Eyebrow>
        <Heading level={2} className="mt-5 text-balance">
          <span className="block">{title[0]}</span>
          <span className="text-fg-mid block">{title[1]}</span>
        </Heading>
        <p className="text-fg-mid mt-5 max-w-2xl text-[18px] leading-relaxed">
          {intro}
        </p>
      </div>
      {threats.map((t, i) => (
        <div key={t.label} className={`lg:col-start-1 ${ROW[i]}`}>
          <ThreatCard t={t} />
        </div>
      ))}
      {responses.map((r, i) => (
        <div key={r.label} className={`lg:col-start-2 ${ROW[i]}`}>
          <ResponseCard r={r} />
        </div>
      ))}
    </div>
  );
}

/** Desktop rows for the responses, beside their threats (row 1 is the title). */
const ROW = ["lg:row-start-2", "lg:row-start-3", "lg:row-start-4"];
