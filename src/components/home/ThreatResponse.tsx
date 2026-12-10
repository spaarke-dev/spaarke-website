import { Eyebrow, Heading } from "@/components/primitives";
import { threatResponse, type Response, type Threat, type ThreatResponseContent } from "@/content/home/r2";
import { ResponseVisualFor } from "./ResponseVisuals";
import { ThreatChartFor } from "./ThreatCharts";

/**
 * Threat and response (owner, 2026-12-08; horizontal from 2026-12-09): the law
 * firm view of "What is Spaarke". Wide screens: the title across the top, the
 * three threats in a row, and Spaarke's response to each in the row below,
 * under its threat. Each card is a subgrid, so labels, titles, bodies, panels
 * and footers line up across a row. Laptops: each threat beside its response.
 * Phones: each threat, then its response.
 */

const MONO = "font-mono-display text-[12px] uppercase tracking-[0.16em]";
/** A card: a flex column, or on wide screens five rows of the section's subgrid. */
const CARD = "flex flex-col rounded-2xl p-6 xl:row-span-5 xl:grid xl:grid-rows-subgrid xl:gap-y-0";
const PANEL = "mt-5 rounded-xl bg-white p-5 sm:p-6";

/** Placement: laptops pair each threat with its response; wide screens put threats on row 2 and responses on row 7. */
const THREAT_AT = [
  "lg:col-start-1 lg:row-start-2 xl:col-start-1 xl:row-start-2",
  "lg:col-start-1 lg:row-start-3 xl:col-start-2 xl:row-start-2",
  "lg:col-start-1 lg:row-start-4 xl:col-start-3 xl:row-start-2",
];
const RESPONSE_AT = [
  "lg:col-start-2 lg:row-start-2 xl:col-start-1 xl:row-start-7 xl:mt-6",
  "lg:col-start-2 lg:row-start-3 xl:col-start-2 xl:row-start-7 xl:mt-6",
  "lg:col-start-2 lg:row-start-4 xl:col-start-3 xl:row-start-7 xl:mt-6",
];

function ThreatCard({ t, at }: { t: Threat; at: string }) {
  return (
    <article className={`${CARD} ${at} border-line-strong border bg-[#fbfbfa]`}>
      <span className={`${MONO} self-start justify-self-start rounded-md bg-[#FFC56B] px-2.5 py-1 font-semibold text-[#1a1a1a]`}>
        {t.label}
      </span>
      <h3 className="font-display mt-4 text-[22px] leading-snug tracking-[-0.01em]">
        <span className="text-fg block font-semibold">{t.kicker}</span>
        <span className="text-fg-mid block font-medium">{t.title}</span>
      </h3>
      <p className="text-fg-mid mt-3 text-[16px] leading-relaxed">{t.body}</p>
      <div className={PANEL}>
        <p className="font-display text-[64px] font-semibold leading-none tracking-[-0.03em] text-[#2f55b8]">{t.stat}</p>
        <p className="text-fg-mid mt-3 text-[15px] leading-relaxed">{t.detail}</p>
        <div className="mt-5">
          <ThreatChartFor chart={t.chart} />
        </div>
        <hr className="border-line-strong my-5" />
        <ul className="m-0 flex list-none flex-col gap-3 p-0">
          {t.figures.map((f) => (
            <li key={f.value} className="grid grid-cols-[76px_1fr] items-baseline gap-3">
              <span className="font-display text-fg text-[20px] font-semibold tabular-nums">{f.value}</span>
              <span className="text-fg-mid text-[14px] leading-snug">{f.text}</span>
            </li>
          ))}
        </ul>
        <p className="text-fg-low mt-4 text-[13px] leading-relaxed">{t.note}</p>
      </div>
      <p className="text-fg-low mt-auto pt-5 text-[12px] xl:mt-0">
        {t.sources.map((s, i) => (
          <span key={s.label}>
            {i > 0 ? "; " : ""}
            {s.url ? (
              <a href={s.url} target="_blank" rel="noopener noreferrer" className="hover:text-fg underline underline-offset-2">
                {s.label}
              </a>
            ) : (
              s.label
            )}
          </span>
        ))}
      </p>
    </article>
  );
}

function ResponseCard({ r, at }: { r: Response; at: string }) {
  return (
    <article className={`${CARD} ${at} border border-[rgba(80,120,220,0.35)] bg-[#edf1fb]`}>
      <span className={`${MONO} self-start justify-self-start rounded-md bg-[#5078DC] px-2.5 py-1 font-semibold text-white`}>
        {r.label}
      </span>
      <h3 className="font-display mt-4 text-[22px] leading-snug tracking-[-0.01em]">
        <span className="block font-semibold text-[#2f55b8]">{r.kicker}</span>
        <span className="text-fg-mid block font-medium">{r.title}</span>
      </h3>
      <p className="text-fg-mid mt-3 text-[16px] leading-relaxed">{r.body}</p>
      <div className={`${PANEL} @container`}>
        <ResponseVisualFor visual={r.visual} />
      </div>
      <a
        href={r.link.href}
        className="group mt-auto inline-flex min-h-11 items-center gap-2 self-start justify-self-start pt-5 text-[15px] font-medium text-[#3d63c4] hover:underline xl:mt-0"
      >
        {r.link.label}
        <span aria-hidden="true" className="motion-safe:transition-transform motion-safe:group-hover:translate-x-1">
          →
        </span>
      </a>
    </article>
  );
}

/** The section for one audience: the law firm content by default, or the corporate content. */
export function ThreatResponse({ content = threatResponse }: { content?: ThreatResponseContent }) {
  const { eyebrow, title, intro, threats, responses } = content;
  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:gap-x-8 xl:grid-cols-3 xl:gap-x-6">
      <div className="mb-4 lg:col-span-2 lg:row-start-1 xl:col-span-3">
        <Eyebrow>{eyebrow}</Eyebrow>
        <Heading level={2} className="mt-5 text-balance">
          <span className="block">{title[0]}</span>
          <span className="block">
            <span className="text-fg-mid">{title[1]}</span> <span className="text-[#2f55b8]">{title[2]}</span>
          </span>
        </Heading>
        <p className="text-fg-mid mt-5 max-w-2xl text-[18px] leading-relaxed">{intro}</p>
      </div>
      {threats.map((t, i) => (
        <ThreatResponsePair key={t.label} t={t} r={responses[i]} i={i} />
      ))}
    </div>
  );
}

/** Phones read each threat, then its response; wider screens place them by grid position. */
function ThreatResponsePair({ t, r, i }: { t: Threat; r: Response; i: number }) {
  return (
    <>
      <ThreatCard t={t} at={THREAT_AT[i]} />
      <ResponseCard r={r} at={`${RESPONSE_AT[i]} ${i < 2 ? "mb-6 lg:mb-0" : ""}`} />
    </>
  );
}
