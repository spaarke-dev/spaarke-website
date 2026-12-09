"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Heading, Shell, Slab } from "@/components/primitives";
import PostCard from "@/components/PostCard";
import type { BlogPostMeta, TagCategories } from "@/lib/blog";
import { useAudienceMaybe } from "@/components/services/audience";
import {
  areas,
  articleAreas,
  articleContentType,
  contentTypes,
  isAreaFilter,
  series,
  type AreaId,
} from "@/content/why-spaarke/areas";
import { articleInterests, interests, type InterestId } from "@/content/why-spaarke/interests";

type AreaFilter = AreaId | typeof series.id | "";

/**
 * Follows `?area=` (the Why Spaarke menu links here). Its own Suspense
 * boundary, so reading the URL does not take the library out of the static
 * HTML: only this empty component waits for the client.
 */
function AreaFromUrl({ onArea }: { onArea: (a: AreaFilter) => void }) {
  const params = useSearchParams();
  const raw = params.get("area");
  useEffect(() => {
    onArea(isAreaFilter(raw) ? raw : "");
  }, [raw, onArea]);
  return null;
}

const PAGE_SIZE = 6;

type Props = {
  posts: BlogPostMeta[];
  tagsByCategory: TagCategories;
};

type FilterKey = "contentType" | "audience";

// Words that should render as ALL-CAPS abbreviations even though
// they're stored lowercase in MDX frontmatter (e.g. "ai-copilot" →
// "AI Copilot", "iq-stack" → "Legal IQ stack"). Add to this set when new
// abbreviation tags are introduced.
const ABBREVIATIONS = new Set([
  "ai",
  "iq",
  "dms",
  "it",
  "loi",
  "saas",
  "rfp",
  "kpi",
  "sla",
]);

function formatTag(tag: string): string {
  return tag
    .split("-")
    .map((w) =>
      ABBREVIATIONS.has(w)
        ? w.toUpperCase()
        : w.charAt(0).toUpperCase() + w.slice(1),
    )
    .join(" ");
}

export function WhySpaarkeLibrary({ posts, tagsByCategory }: Props) {
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<Record<FilterKey, string>>({
    contentType: "",
    audience: "",
  });
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [area, setArea] = useState<AreaFilter>("");
  /** Interest filter (2026-12-08), alongside the topic, type and audience filters. */
  const [interest, setInterest] = useState<InterestId | "">("");
  const audience = useAudienceMaybe() ?? "firm";

  /** A topic choice: filter, and keep the URL shareable. */
  const chooseArea = (a: AreaFilter) => {
    setArea(a);
    try {
      const url = new URL(window.location.href);
      if (a) url.searchParams.set("area", a);
      else url.searchParams.delete("area");
      url.hash = "";
      window.history.replaceState(window.history.state, "", url);
    } catch {
      /* ignore */
    }
  };

  // Audience options = function (roles) + organization (org type) merged
  const audienceOptions = useMemo(
    () =>
      [...tagsByCategory.function, ...tagsByCategory.organization]
        .sort()
        .map((t) => ({ value: t, label: formatTag(t) })),
    [tagsByCategory],
  );

  // Only the content types that have an article, so the filter never offers
  // an empty choice (News and Release notes join it with their first piece).
  const typeOptions = useMemo(() => {
    const present = new Set(posts.map((p) => articleContentType(p.slug)));
    return contentTypes
      .filter((t) => present.has(t.id))
      .map((t) => ({ value: t.id, label: t.label }));
  }, [posts]);

  // Topic areas in the visitor's terms, then the series.
  const topicOptions = areas.map((a) => ({ value: a.id, label: a.label[audience] }));
  const seriesOptions = [{ value: series.id, label: series.label }];

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = posts.filter((p) => {
      if (area === series.id) {
        if (!series.slugs.includes(p.slug)) return false;
      } else if (area && !articleAreas(p.slug, p.tags).includes(area)) {
        return false;
      }
      if (interest && !articleInterests(p.slug, p.tags).includes(interest)) return false;
      if (q) {
        const haystack = `${p.title} ${p.summary ?? ""} ${p.description ?? ""}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      if (filters.contentType && articleContentType(p.slug) !== filters.contentType)
        return false;
      if (filters.audience) {
        const inFunction = p.tags.function.includes(filters.audience);
        const inOrg = p.tags.organization.includes(filters.audience);
        if (!inFunction && !inOrg) return false;
      }
      return true;
    });
    // A series reads in order. Otherwise the visitor's own audience comes
    // first (law firm pieces for the Law Firm view), newest first within each.
    if (area === series.id) {
      return list.sort((a, b) => series.slugs.indexOf(a.slug) - series.slugs.indexOf(b.slug));
    }
    const mine = audience === "firm" ? "law-firm" : "corporate-legal";
    return [...list.filter((p) => p.tags.organization.includes(mine)), ...list.filter((p) => !p.tags.organization.includes(mine))];
  }, [posts, search, filters, area, audience, interest]);

  // Reset to first page whenever search or filters change.
  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [search, filters, area, interest]);

  const visiblePosts = filtered.slice(0, visibleCount);
  const hasMore = filtered.length > visibleCount;

  const update = (key: FilterKey, value: string) =>
    setFilters((prev) => ({ ...prev, [key]: value }));

  // What the reader is looking at, as removable tags above the filters
  // (owner, 2026-12-03): a dropdown shows one choice at a time, and three of
  // them side by side do not say at a glance what the list below is.
  const active: { key: string; label: string; clear: () => void }[] = [];
  if (area) {
    active.push({
      key: "area",
      label: area === series.id ? series.label : (areas.find((a) => a.id === area)?.label[audience] ?? area),
      clear: () => chooseArea(""),
    });
  }
  if (interest) {
    active.push({ key: "interest", label: interests.find((i) => i.id === interest)?.label ?? interest, clear: () => setInterest("") });
  }
  if (filters.contentType) {
    active.push({
      key: "contentType",
      label: contentTypes.find((t) => t.id === filters.contentType)?.label ?? filters.contentType,
      clear: () => update("contentType", ""),
    });
  }
  if (filters.audience) {
    active.push({ key: "audience", label: formatTag(filters.audience), clear: () => update("audience", "") });
  }
  if (search.trim()) {
    active.push({ key: "search", label: `“${search.trim()}”`, clear: () => setSearch("") });
  }
  const clearAll = () => {
    chooseArea("");
    setInterest("");
    setFilters({ contentType: "", audience: "" });
    setSearch("");
  };

  return (
    <Slab id="library" tone="light" className="scroll-mt-24 pb-32 md:pb-40">
      <Suspense fallback={null}>
        <AreaFromUrl onArea={setArea} />
      </Suspense>
      <Shell>
        <div className="mx-auto max-w-3xl text-center">
          <Heading level={2}>
            Legal operations is complex.
            <br />
            Rethink what’s possible.
          </Heading>
        </div>

        {/* Interests (2026-12-08): one tap to the articles on a subject. */}
        <div role="group" aria-label="Filter by interest" className="mt-12 flex flex-wrap justify-center gap-2">
          {interests.map((i) => {
            const on = interest === i.id;
            return (
              <button
                key={i.id}
                type="button"
                aria-pressed={on}
                onClick={() => setInterest(on ? "" : i.id)}
                className={`min-h-11 rounded-full border px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5078DC] ${
                  on ? "border-[#5078DC] bg-[#5078DC] text-white" : "border-line text-fg hover:border-fg"
                }`}
              >
                {i.label}
              </button>
            );
          })}
        </div>

        {/* What the list shows: the active filters as tags, each removable. */}
        <div className="mt-8 flex min-h-9 flex-wrap items-center gap-2" aria-live="polite">
          <span className="text-fg-mid mr-1 text-sm">Showing</span>
          {active.length === 0 ? (
            <span className="border-line text-fg-mid rounded-full border px-3 py-1 text-sm">All articles</span>
          ) : (
            <>
              {active.map((t) => (
                <span
                  key={t.key}
                  className="inline-flex items-center gap-1 rounded-full bg-[#5078DC] py-1 pl-3 pr-1 text-sm font-medium text-white"
                >
                  {t.label}
                  <button
                    type="button"
                    onClick={t.clear}
                    aria-label={`Remove filter: ${t.label}`}
                    className="flex h-6 w-6 items-center justify-center rounded-full transition-colors hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                  >
                    <svg aria-hidden="true" viewBox="0 0 12 12" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round">
                      <path d="M3 3l6 6M9 3l-6 6" />
                    </svg>
                  </button>
                </span>
              ))}
              {active.length > 1 && (
                <button
                  type="button"
                  onClick={clearAll}
                  className="text-fg-mid hover:text-fg focus-visible:ring-spaarke-blue ml-1 rounded text-sm underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2"
                >
                  Clear all
                </button>
              )}
            </>
          )}
        </div>

        {/* Filter bar: keyword search, then topic, content type and audience.
            Asking the library a question is the floating chat button
            (ArticleInsights/FloatingButton), so search is back in the first slot. */}
        <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <label className="border-line bg-surface flex items-center gap-2 rounded-md border px-3 py-2.5">
            <svg
              className="text-fg-low h-4 w-4 flex-shrink-0"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="7" />
              <path d="M21 21l-4.3-4.3" strokeLinecap="round" />
            </svg>
            <input
              type="search"
              placeholder="Search all articles"
              aria-label="Search all articles"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="text-fg placeholder:text-fg-low w-full bg-transparent text-sm outline-none"
            />
          </label>

          {/* Topic: the five areas in the visitor's terms, then the series. The
              Why Spaarke menu links here with ?area=. */}
          <FilterSelect
            label="All topics"
            ariaLabel="Topic"
            value={area}
            options={topicOptions}
            group={{ label: "Series", options: seriesOptions }}
            onChange={(v) => chooseArea(isAreaFilter(v) ? v : "")}
          />
          <FilterSelect
            label="All content types"
            ariaLabel="Content type"
            value={filters.contentType}
            options={typeOptions}
            onChange={(v) => update("contentType", v)}
          />
          <FilterSelect
            label="All audiences"
            ariaLabel="Audience"
            value={filters.audience}
            options={audienceOptions}
            onChange={(v) => update("audience", v)}
          />
        </div>

        <div className="text-fg-mid mt-3 text-sm">
          Showing {visiblePosts.length} of {filtered.length}
          {filtered.length !== posts.length && ` (filtered from ${posts.length})`}
        </div>

        {/* Cards */}
        {filtered.length === 0 ? (
          <p className="text-fg-mid mt-12 text-center">
            No articles match your filters.
          </p>
        ) : (
          <>
            <div className="mt-8 grid grid-cols-1 gap-8 md:grid-cols-2 md:gap-10 lg:gap-12">
              {visiblePosts.map((post) => (
                <PostCard key={post.slug} post={post} variant="portrait" />
              ))}
            </div>

            {hasMore && (
              <div className="mt-12 flex justify-center">
                <button
                  type="button"
                  onClick={() =>
                    setVisibleCount((n) => n + PAGE_SIZE)
                  }
                  className="border-line text-fg hover:border-fg focus-visible:ring-spaarke-blue rounded-full border px-6 py-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2"
                >
                  Load more articles
                  <span className="text-fg-mid ml-2 font-normal">
                    ({filtered.length - visibleCount} more)
                  </span>
                </button>
              </div>
            )}
          </>
        )}
      </Shell>
    </Slab>
  );
}

type Option = { value: string; label: string };

type SelectProps = {
  /** The "everything" choice, shown when nothing is selected. */
  label: string;
  ariaLabel: string;
  value: string;
  options: Option[];
  /** Extra choices under their own heading (the series under Topic). */
  group?: { label: string; options: Option[] };
  onChange: (value: string) => void;
};

function FilterSelect({ label, ariaLabel, value, options, group, onChange }: SelectProps) {
  return (
    <div className="border-line bg-surface relative rounded-md border">
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label={ariaLabel}
        className="text-fg w-full appearance-none bg-transparent px-3 py-2.5 text-sm outline-none"
      >
        <option value="">{label}</option>
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
        {group ? (
          <optgroup label={group.label}>
            {group.options.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </optgroup>
        ) : null}
      </select>
      <svg
        aria-hidden="true"
        className="text-fg-low pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      >
        <path
          d="M6 9l6 6 6-6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}
