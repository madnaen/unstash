import React, { useMemo, useState } from 'react';
import {
  formatNumber,
  formatShortDate,
  MONTH_LABELS_EN,
  MONTH_LABELS_ID,
} from '../lib/analytics.ts';
import type { ContributionDay, Locale } from '../lib/types.ts';

interface ContributionHeatmapProps {
  days: ContributionDay[];
  year: number;
  locale: Locale;
  lessLabel: string;
  moreLabel: string;
}

const HEAT_VARS = [
  'var(--heat-0)',
  'var(--heat-1)',
  'var(--heat-2)',
  'var(--heat-3)',
  'var(--heat-4)',
];

export const ContributionHeatmap: React.FC<ContributionHeatmapProps> = ({
  days,
  year,
  locale,
  lessLabel,
  moreLabel,
}) => {
  const [selectedDay, setSelectedDay] = useState<ContributionDay | null>(null);

  const { weeks, monthMarkers } = useMemo(() => {
    if (days.length === 0) return { weeks: [] as Array<Array<ContributionDay | null>>, monthMarkers: [] as Array<{ weekIdx: number; label: string }> };

    const sorted = [...days].sort((a, b) => a.date.localeCompare(b.date));
    const firstDate = new Date(`${sorted[0].date}T00:00:00Z`);
    const leadingEmpty = firstDate.getUTCDay();

    const padded: Array<ContributionDay | null> = [
      ...Array.from({ length: leadingEmpty }, () => null),
      ...sorted,
    ];

    const grid: Array<Array<ContributionDay | null>> = [];
    for (let i = 0; i < padded.length; i += 7) {
      const col = padded.slice(i, i + 7);
      while (col.length < 7) col.push(null);
      grid.push(col);
    }

    const labels = locale === 'id' ? MONTH_LABELS_ID : MONTH_LABELS_EN;
    const markers: Array<{ weekIdx: number; label: string }> = [];
    let lastMonth = -1;
    grid.forEach((col, weekIdx) => {
      const firstReal = col.find((d) => d !== null && d.date.startsWith(`${year}-`));
      if (firstReal) {
        const m = Number(firstReal.date.slice(5, 7)) - 1;
        if (m !== lastMonth) {
          markers.push({ weekIdx, label: labels[m] });
          lastMonth = m;
        }
      }
    });

    return { weeks: grid, monthMarkers: markers };
  }, [days, locale, year]);

  if (weeks.length === 0) return null;

  const activeInfo = selectedDay;

  return (
    <div className="w-full">
      <div className="heat-scroll overflow-x-auto pb-2">
        <div className="inline-block min-w-full">
          <div className="flex gap-[3px] mb-1.5 pl-0.5">
            {weeks.map((_, idx) => {
              const marker = monthMarkers.find((m) => m.weekIdx === idx);
              return (
                <div key={idx} className="w-[11px] sm:w-[12px] shrink-0 font-mono-data text-[10px] text-[var(--ink-secondary)]">
                  {marker ? marker.label : ''}
                </div>
              );
            })}
          </div>
          <div className="flex gap-[3px]" role="grid" aria-label={`Contribution calendar ${year}`}>
            {weeks.map((col, wIdx) => (
              <div key={wIdx} className="flex flex-col gap-[3px] shrink-0" role="row">
                {col.map((day, dIdx) =>
                  day ? (
                    <button
                      key={day.date}
                      type="button"
                      onClick={() => setSelectedDay(day)}
                      onFocus={() => setSelectedDay(day)}
                      onMouseEnter={() => setSelectedDay(day)}
                      aria-label={`${formatShortDate(day.date, locale)}: ${day.count} ${locale === 'id' ? 'kontribusi' : 'contributions'}`}
                      className="w-[11px] h-[11px] sm:w-[12px] sm:h-[12px] rounded-[2px] border-0 p-0 cursor-pointer transition-transform hover:scale-125 focus-visible:scale-125"
                      style={{
                        backgroundColor: HEAT_VARS[day.level],
                        outlineOffset: '1px',
                      }}
                    />
                  ) : (
                    <span
                      key={`empty-${wIdx}-${dIdx}`}
                      className="w-[11px] h-[11px] sm:w-[12px] sm:h-[12px]"
                      aria-hidden="true"
                    />
                  )
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 font-mono-data text-xs text-[var(--ink-secondary)]">
        <div className="min-h-[20px]">
          {activeInfo ? (
            <span>
              <strong className="text-[var(--ink-primary)] font-semibold">
                {formatNumber(activeInfo.count, locale)}
              </strong>{' '}
              {locale === 'id' ? 'kontribusi pada' : 'contributions on'}{' '}
              {formatShortDate(activeInfo.date, locale)}
            </span>
          ) : (
            <span>
              {locale === 'id'
                ? 'Pilih kotak untuk melihat detail harian.'
                : 'Select any cell to inspect daily count.'}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <span>{lessLabel}</span>
          {HEAT_VARS.map((color, idx) => (
            <span
              key={idx}
              className="w-3 h-3 rounded-[2px] inline-block border border-[var(--rule-light)]"
              style={{ backgroundColor: color }}
              aria-hidden="true"
            />
          ))}
          <span>{moreLabel}</span>
        </div>
      </div>
    </div>
  );
};
