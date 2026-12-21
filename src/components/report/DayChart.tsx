"use client";
import { useState } from "react";
import type { DayBar } from "@/lib/report";
import { dateIn, type Lang } from "@/lib/i18n";
import { useLang } from "@/components/i18n/useLang";
import { STRINGS } from "./strings";

/** Lost money per day: this week's bars in the one hue, the same weekday last week as a grey tick. */
export function DayChart({ days, before, currency }: { days: DayBar[]; before: DayBar[]; currency: string }) {
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const width = 340;
  const height = 180;
  const left = 44;
  const bottom = 22;
  const top = 8;
  const plotWidth = width - left - 4;
  const plotHeight = height - top - bottom;
  const peak = Math.max(1, ...days.map((day) => day.lost), ...before.map((day) => day.lost));
  const step = niceStep(peak / 3);
  const max = Math.ceil((peak * 1.05) / step) * step;
  const ticks = Array.from({ length: Math.round(max / step) + 1 }, (_, index) => index * step);
  const slot = plotWidth / days.length;
  const barWidth = Math.min(26, slot * 0.56);
  const y = (value: number) => top + plotHeight - (value / max) * plotHeight;
  const { lang } = useLang();
  const t = STRINGS[lang].chart;

  const selectedIndex = selectedDay ? days.findIndex((day) => day.day === selectedDay) : -1;
  const selected = selectedIndex >= 0 ? days[selectedIndex] : null;
  const selectedText = selected
    ? t.bar(
        weekday(selected.day, lang, { weekday: "short" }),
        currency,
        selected.lost,
        selected.asks,
        before[selectedIndex] ? weekday(before[selectedIndex].day, lang, { weekday: "short" }) : "",
        before[selectedIndex]?.lost ?? 0,
      )
    : null;

  function toggleDay(dayKey: string) {
    setSelectedDay((prev) => (prev === dayKey ? null : dayKey));
  }

  return (
    <figure className="day-chart">
      {/* Time runs left to right in both languages, so the plot keeps a left-to-right layout. */}
      <div dir="ltr">
        <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={t.label(currency)}>
          {ticks.map((tick) => (
            <g key={tick}>
              <line x1={left} x2={width - 4} y1={y(tick)} y2={y(tick)} stroke={tick === 0 ? "#bdbab5" : "var(--grid)"} strokeWidth={tick === 0 ? 1.5 : 1} />
              <text x={left - 6} y={y(tick) + 4} textAnchor="end" className="axis">
                {tick >= 1000 ? `${tick / 1000}k` : tick}
              </text>
            </g>
          ))}
          {days.map((day, index) => {
            const slotX = left + index * slot;
            const x = slotX + (slot - barWidth) / 2;
            const previous = before[index]?.lost ?? 0;
            const isSelected = selectedDay === day.day;
            const label = t.bar(
              weekday(day.day, lang, { weekday: "short" }),
              currency,
              day.lost,
              day.asks,
              before[index] ? weekday(before[index].day, lang, { weekday: "short" }) : "",
              previous,
            );
            return (
              <g
                key={day.day}
                role="button"
                tabIndex={0}
                aria-pressed={isSelected}
                aria-label={label}
                className={`day-bar${isSelected ? " is-selected" : ""}`}
                onClick={() => toggleDay(day.day)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    toggleDay(day.day);
                  }
                }}
              >
                <rect x={slotX} y={top} width={slot} height={plotHeight + bottom} fill="transparent" />
                <rect className="day-bar-fill" x={x} y={y(day.lost)} width={barWidth} height={Math.max(0, y(0) - y(day.lost))} fill="var(--hue)">
                  <title>{label}</title>
                </rect>
                {previous > 0 && <line x1={x - 3} x2={x + barWidth + 3} y1={y(previous)} y2={y(previous)} stroke="#6b6a67" strokeWidth={2} />}
                <text x={x + barWidth / 2} y={height - 6} textAnchor="middle" className="axis">
                  {index === days.length - 1 ? t.today : weekday(day.day, lang, t.axisDay)}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
      <figcaption className="legend">
        <span><i className="swatch swatch-bar" /> {t.thisWeek}</span>
        <span><i className="swatch swatch-tick" /> {t.lastWeek}</span>
      </figcaption>
      <p className={`day-detail${selectedText ? " is-active" : ""}`} aria-live="polite">
        {selectedText ?? t.tapHint}
      </p>
    </figure>
  );
}

/** The weekday of a "YYYY-MM-DD" key, read as a local date so it never slips a day. */
function weekday(key: string, lang: Lang, options: Intl.DateTimeFormatOptions): string {
  const [y, m, d] = key.split("-").map(Number);
  return dateIn(lang, new Date(y, m - 1, d), options);
}

function niceStep(raw: number): number {
  const power = 10 ** Math.floor(Math.log10(Math.max(raw, 1)));
  const fraction = raw / power;
  return (fraction <= 1 ? 1 : fraction <= 2 ? 2 : fraction <= 5 ? 5 : 10) * power;
}