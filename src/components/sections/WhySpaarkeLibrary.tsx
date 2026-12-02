"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { LibraryAskButton } from "@/components/ArticleInsights";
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
  /**
   * Whether the assistant takes the first slot of the filter bar, where the
   * search box used to be. When it does not, the search box renders instead, so
   * turning the assistant off restores search rather than leaving a gap.
   *
   * A flag rather than the element itself. Passing the element made React attribute
   * it to the page that created it and warn about a missing key, because an element
   * built in one component and rendered among another's static siblings is not
   * covered by the compiler's static-children optimisation. This also matches how
   * `RailEntry` already works on the article page: the component reads the context
   * itself, and only renders where a provider exists.
   */
  assistant?: boolean;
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

export function WhySpaarkeLibrary({ posts, tagsByCategory, assistant }: Props) {
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<Record<FilterKey, string>>({
    contentType: "",
    audience: "",
  });
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [area, setArea] = useState<AreaFilter>("");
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
  }, [posts, search, filters, area, audience]);

  // Reset to first page whenever search or filters change.
  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [search, filters, area]);

  const visiblePosts = filtered.slice(0, visibleCount);
  const hasMore = filtered.length > visibleCount;

  const update = (key: FilterKey, value: string) =>
    setFilters((prev) => ({ ...prev, [key]: value }));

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
            Rethink what's possible.
          </Heading>
        </div>


        {/* Filter bar. The first slot is the assistant where it is switched on and
            the search box where it is not. Keyword search matches titles and
            excerpts across twenty-four articles; a question reaches the whole
            corpus and comes back citing the piece that answers it. The filters
            stay either way, because narrowing by topic is a different job from
            asking a question. */}
        <div
          className={`mt-12 grid grid-cols-1 gap-3 ${
            assistant
              ? "md:grid-cols-[1fr_1fr_1fr_1.4fr]"
              : "md:grid-cols-[1.4fr_1fr_1fr_1fr]"
          }`}
        >
          {assistant || (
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
                placeholder="Search all resources"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="text-fg placeholder:text-fg-low w-full bg-transparent text-sm outline-none"
              />
            </label>
          )}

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

          {/* Last, and the wide column. The filters are the familiar thing; this
              is the one control here that does something the reader has not seen
              before, and matched to them it disappeared into the row. */}
          {assistant && <LibraryAskButton />}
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
