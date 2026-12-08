"use client";

import { useMemo, useState } from "react";
import {
  addDays,
  allTimeZones,
  dateKeyOf,
  dayLabel,
  formatTime,
  groupByDay,
  inputBase,
  inputBorder,
  labelClass,
  weekdayOf,
} from "@/components/meet/shared";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

type Props = {
  slots: string[];
  timeZone: string;
  onTimeZoneChange: (tz: string) => void;
  selected: string | null;
  onSelect: (iso: string) => void;
  durationMinutes: number;
  /** Shown above the calendar; defaults to "Choose a day". */
  dayHeading?: string;
  /** Stacks the calendar above the times, for a narrow side panel. */
  compact?: boolean;
  /** With compact, puts the small calendar and the times side by side once there is room. */
  split?: boolean;
  /** Prefix for element IDs, so two pickers can share a page. */
  idPrefix?: string;
};

/** The YYYY-MM-01 key of the month a day falls in. */
function monthOf(key: string): string {
  return `${key.slice(0, 7)}-01`;
}

/** The first day of the month after the one given. */
function nextMonth(month: string): string {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10);
}

function prevMonth(month: string): string {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 2, 1)).toISOString().slice(0, 10);
}

/**
 * A month calendar of the booking window with the open times for the chosen
 * day beside it, one month at a time with arrows to the others. Days with no
 * open time are shown but disabled, so the visitor can see the shape of the
 * window rather than a list with gaps.
 */
export function SlotPicker({
  slots,
  timeZone,
  onTimeZoneChange,
  selected,
  onSelect,
  durationMinutes,
  dayHeading = "Choose a day",
  compact = false,
  split = false,
  idPrefix = "meet",
}: Props) {
  const byDay = useMemo(() => groupByDay(slots, timeZone), [slots, timeZone]);
  const dayKeys = useMemo(() => [...byDay.keys()].sort(), [byDay]);
  const zones = useMemo(() => allTimeZones(timeZone), [timeZone]);

  const [chosenDay, setChosenDay] = useState<string | null>(null);
  const selectedDay = selected ? dateKeyOf(selected, timeZone) : null;
  // The chosen day falls back to the selected slot's day, then the first open
  // day, so a zone change or a refreshed list never leaves an empty pane.
  const activeDay =
    (chosenDay && byDay.has(chosenDay) && chosenDay) ||
    (selectedDay && byDay.has(selectedDay) && selectedDay) ||
    dayKeys[0] ||
    null;

  // The months the window covers, from today's to the last open day's.
  const today = dateKeyOf(new Date().toISOString(), timeZone);
  const firstMonth = monthOf(today);
  const lastMonth = dayKeys.length ? monthOf(dayKeys[dayKeys.length - 1]) : firstMonth;
  const [chosenMonth, setChosenMonth] = useState<string | null>(null);
  const shownMonth = (() => {
    const m = chosenMonth ?? (activeDay ? monthOf(activeDay) : firstMonth);
    return m < firstMonth ? firstMonth : m > lastMonth ? lastMonth : m;
  })();

  // One month: blanks up to its first weekday, then each of its days.
  const monthEnd = addDays(nextMonth(shownMonth), -1);
  const cells: ({ key: string; inWindow: boolean } | null)[] = [];
  for (let i = 0; i < weekdayOf(shownMonth); i++) cells.push(null);
  for (let k = shownMonth; k <= monthEnd; k = addDays(k, 1)) cells.push({ key: k, inWindow: k >= today });

  /** Show another month, choosing its first open day so the times follow. */
  function goToMonth(month: string) {
    setChosenMonth(month);
    const firstOpen = dayKeys.find((k) => monthOf(k) === month);
    if (firstOpen) setChosenDay(firstOpen);
  }

  const times = activeDay ? (byDay.get(activeDay) ?? []) : [];
  const monthTitle = dayLabel(shownMonth, { month: "long", year: "numeric" });
  const canBack = shownMonth > firstMonth;
  const canForward = shownMonth < lastMonth;
  const arrow =
    "text-fg flex h-9 w-9 items-center justify-center rounded-full border border-line-strong hover:border-cta-blue disabled:cursor-default disabled:opacity-30 disabled:hover:border-line-strong focus-visible:ring-cta-blue focus-visible:outline-none focus-visible:ring-2";

  return (
    <div
      className={
        compact && split
          ? "grid grid-cols-1 gap-8 sm:grid-cols-[minmax(0,19rem)_minmax(0,1fr)] sm:gap-10"
          : compact
            ? "grid grid-cols-1 gap-8"
            : "grid grid-cols-1 gap-10 md:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] md:gap-12"
      }
    >
      <div className="min-w-0 max-w-[22rem]">
        <h2 className="font-display text-fg text-lg font-medium">{dayHeading}</h2>
        <div className="mt-4 flex items-center justify-between gap-3">
          <button type="button" className={arrow} disabled={!canBack} onClick={() => goToMonth(prevMonth(shownMonth))}>
            <span className="sr-only">Previous month</span>
            <svg aria-hidden="true" className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M15 6l-6 6 6 6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          <p className="text-fg text-[15px] font-medium" aria-live="polite">
            {monthTitle}
          </p>
          <button type="button" className={arrow} disabled={!canForward} onClick={() => goToMonth(nextMonth(shownMonth))}>
            <span className="sr-only">Next month</span>
            <svg aria-hidden="true" className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M9 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </div>

        <div className="mt-4 grid grid-cols-7 gap-1" role="group" aria-label={`Days in ${monthTitle}`}>
          {WEEKDAYS.map((d) => (
            <div key={d} className="text-fg-low pb-2 text-center font-mono text-[10px] uppercase tracking-[0.14em]">
              {d}
            </div>
          ))}
          {cells.map((cell, i) => {
            if (!cell) return <div key={`pad-${i}`} aria-hidden="true" />;
            const { key, inWindow } = cell;
            const open = byDay.has(key);
            const isActive = key === activeDay;
            const label = dayLabel(key, { weekday: "long", month: "long", day: "numeric" });
            return (
              <button
                key={key}
                type="button"
                disabled={!open}
                aria-pressed={isActive}
                aria-label={open ? `${label}, ${byDay.get(key)!.length} times open` : `${label}, no times open`}
                onClick={() => setChosenDay(key)}
                className={[
                  "flex h-10 flex-col items-center justify-center rounded-lg text-sm transition-colors",
                  "focus-visible:ring-cta-blue focus-visible:outline-none focus-visible:ring-2",
                  isActive
                    ? "bg-cta-blue font-medium text-white"
                    : open
                      ? "border-line-strong text-fg hover:border-cta-blue border"
                      : inWindow
                        ? "text-fg-low/60 cursor-default"
                        : "text-fg-low/30 cursor-default",
                ].join(" ")}
              >
                {Number(key.slice(8))}
              </button>
            );
          })}
        </div>

        <div className={compact ? "mt-6" : "mt-8"}>
          <label htmlFor={`${idPrefix}-tz`} className={labelClass}>
            Time zone
          </label>
          <div className="relative">
            <select
              id={`${idPrefix}-tz`}
              value={timeZone}
              onChange={(e) => onTimeZoneChange(e.target.value)}
              className={`${inputBase} ${inputBorder(false)} appearance-none pr-8`}
            >
              {zones.map((z) => (
                <option key={z} value={z}>
                  {z.replace(/_/g, " ")}
                </option>
              ))}
            </select>
            <svg
              aria-hidden="true"
              className="text-fg-low pointer-events-none absolute right-0 top-1/2 h-4 w-4 -translate-y-1/2"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path d="M6 9l6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
        </div>
      </div>

      <div>
        <h2 className="font-display text-fg text-lg font-medium">
          {activeDay ? dayLabel(activeDay, { weekday: "long", month: "long", day: "numeric" }) : "Times"}
        </h2>
        <p className="text-fg-low mt-1 text-sm">{durationMinutes} minute meeting, Microsoft Teams</p>
        <div className={`mt-5 grid gap-2 ${compact && !split ? "grid-cols-3" : split ? "grid-cols-[repeat(auto-fill,minmax(4.75rem,1fr))]" : "grid-cols-2 sm:grid-cols-3"}`} role="group" aria-label="Open times">
          {times.map((iso) => {
            const isSelected = iso === selected;
            return (
              <button
                key={iso}
                type="button"
                aria-pressed={isSelected}
                onClick={() => onSelect(iso)}
                className={[
                  `whitespace-nowrap rounded-full border py-2.5 font-medium transition-colors ${split ? "px-2 text-[13px]" : "px-3 text-sm"}`,
                  "focus-visible:ring-cta-blue focus-visible:outline-none focus-visible:ring-2",
                  isSelected
                    ? "border-cta-blue bg-cta-blue text-white"
                    : "border-line-strong text-fg hover:border-cta-blue",
                ].join(" ")}
              >
                {formatTime(iso, timeZone)}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
