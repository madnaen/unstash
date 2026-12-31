import React from 'react';
import {
  formatNumber,
  formatShortDate,
  MONTH_LABELS_EN,
  MONTH_LABELS_ID,
  WEEKDAY_LABELS_EN,
  WEEKDAY_LABELS_ID,
} from '../lib/analytics.ts';
import type { CopyDict } from '../lib/i18n.ts';
import type { Locale, Theme, UnstashReport } from '../lib/types.ts';
import { ContributionHeatmap } from './ContributionHeatmap.tsx';
import { KeyIcon } from './Icons.tsx';
import { PosterPreview } from './PosterPreview.tsx';

interface ChapterProps {
  report: UnstashReport;
  locale: Locale;
  theme: Theme;
  copy: CopyDict;
  onOpenTokenModal: () => void;
}

export const IntroChapter: React.FC<ChapterProps> = ({ report, locale, copy }) => {
  return (
    <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-end">
      <div className="md:col-span-7 space-y-6">
        <div className="flex items-center gap-4">
          <img
            src={report.profile.avatarUrl}
            alt={report.profile.name || report.username}
            className="w-16 h-16 sm:w-20 sm:h-20 rounded-md object-cover border-2 border-[var(--rule-ink)] shrink-0"
          />
          <div className="min-w-0">
            <a
              href={report.profile.htmlUrl}
              target="_blank"
              rel="noreferrer"
              className="font-mono-data text-sm text-[var(--accent)] hover:underline break-all"
            >
              @{report.username}
            </a>
            <h2 className="font-display text-4xl sm:text-5xl leading-none mt-1 truncate">
              {report.profile.name || report.username}
            </h2>
            {report.profile.location && (
              <p className="mt-1 text-xs font-mono-data text-[var(--ink-secondary)]">
                {report.profile.location}
              </p>
            )}
          </div>
        </div>

        {report.profile.bio && (
          <p className="text-base sm:text-lg leading-relaxed text-[var(--ink-secondary)] max-w-xl">
            {report.profile.bio}
          </p>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-4 pt-4 border-t border-[var(--rule-light)]">
          <div>
            <div className="font-mono-data text-xs text-[var(--ink-secondary)]">
              {copy.metrics.reposCreated}
            </div>
            <div className="font-display text-3xl sm:text-4xl mt-1">
              {formatNumber(report.reposCreatedInYear.length, locale)}
            </div>
          </div>
          <div>
            <div className="font-mono-data text-xs text-[var(--ink-secondary)]">
              {copy.metrics.followers}
            </div>
            <div className="font-display text-3xl sm:text-4xl mt-1">
              {formatNumber(report.profile.followers, locale)}
            </div>
          </div>
          <div>
            <div className="font-mono-data text-xs text-[var(--ink-secondary)]">
              {copy.metrics.accountAge}
            </div>
            <div className="font-display text-3xl sm:text-4xl mt-1">
              {report.accountAgeYears} {copy.metrics.yearsUnit}
            </div>
          </div>
        </div>
      </div>

      <div className="md:col-span-5 md:text-right border-t md:border-t-0 md:border-l border-[var(--rule-light)] pt-6 md:pt-0 md:pl-8">
        <div className="font-mono-data text-xs text-[var(--ink-secondary)]">
          {report.totalContributions !== null ? copy.metrics.contributions : copy.metrics.reposActive}
        </div>
        <div className="font-display text-[clamp(4.5rem,12vw,7.5rem)] leading-[0.88] text-[var(--accent)] mt-2">
          {report.totalContributions !== null
            ? formatNumber(report.totalContributions, locale)
            : formatNumber(report.reposActiveInYear.length, locale)}
        </div>
        <div className="font-mono-data text-xs text-[var(--ink-secondary)] mt-3">
          {report.dataSource === 'graphql' ? copy.sourceGraphql : copy.sourceRest}
          {report.includesPrivate ? (locale === 'id' ? ' · termasuk repo privat' : ' · includes private') : ''}
        </div>
      </div>
    </div>
  );
};

export const StreakChapter: React.FC<ChapterProps> = ({
  report,
  locale,
  copy,
  onOpenTokenModal,
}) => {
  if (!report.streaks) {
    return (
      <div className="surface-card rounded-lg p-6 sm:p-8 flex flex-col sm:flex-row items-start justify-between gap-6">
        <div className="max-w-xl">
          <div className="flex items-center gap-2 text-[var(--accent)] font-mono-data text-xs font-semibold">
            <KeyIcon className="w-4 h-4" />
            <span>GRAPHQL REQUIRED</span>
          </div>
          <h3 className="font-display text-3xl sm:text-4xl mt-2">{copy.streakMissingTitle}</h3>
          <p className="mt-3 text-sm sm:text-base leading-relaxed text-[var(--ink-secondary)]">
            {copy.streakMissingBody}
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenTokenModal}
          className="btn-primary px-5 text-sm shrink-0"
        >
          {copy.connectTokenBtn}
        </button>
      </div>
    );
  }

  const { streaks } = report;
  const monthLabels = locale === 'id' ? MONTH_LABELS_ID : MONTH_LABELS_EN;
  const weekdayLabels = locale === 'id' ? WEEKDAY_LABELS_ID : WEEKDAY_LABELS_EN;
  const maxWeekday = Math.max(...streaks.weekdayTotals, 1);

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-6 items-end pb-8 border-b border-[var(--rule-light)]">
        <div className="sm:col-span-6">
          <div className="font-mono-data text-xs text-[var(--ink-secondary)]">
            {copy.metrics.longestStreak}
          </div>
          <div className="font-display text-[clamp(4.2rem,11vw,7rem)] leading-[0.9] text-[var(--accent)] mt-2">
            {formatNumber(streaks.longestStreak, locale)}{' '}
            <span className="text-3xl sm:text-4xl text-[var(--ink-primary)]">{copy.metrics.daysUnit}</span>
          </div>
          {streaks.longestStart && streaks.longestEnd && (
            <p className="mt-2 font-mono-data text-xs text-[var(--ink-secondary)]">
              {formatShortDate(streaks.longestStart, locale)} - {formatShortDate(streaks.longestEnd, locale)}
            </p>
          )}
        </div>

        <div className="sm:col-span-6 grid grid-cols-2 gap-6">
          <div>
            <div className="font-mono-data text-xs text-[var(--ink-secondary)]">
              {copy.metrics.currentStreak}
            </div>
            <div className="font-display text-4xl sm:text-5xl mt-1">
              {formatNumber(streaks.currentStreak, locale)}
              <span className="text-xl ml-1 text-[var(--ink-secondary)]">{copy.metrics.daysUnit}</span>
            </div>
          </div>
          <div>
            <div className="font-mono-data text-xs text-[var(--ink-secondary)]">
              {copy.metrics.activeDays}
            </div>
            <div className="font-display text-4xl sm:text-5xl mt-1">
              {formatNumber(streaks.activeDays, locale)}
              <span className="text-xl ml-1 text-[var(--ink-secondary)]">
                ({Math.round(streaks.activeRatio * 100)}%)
              </span>
            </div>
          </div>
          <div>
            <div className="font-mono-data text-xs text-[var(--ink-secondary)]">
              {copy.metrics.busiestMonth}
            </div>
            <div className="font-display text-3xl sm:text-4xl mt-1">
              {streaks.busiestMonth ? monthLabels[streaks.busiestMonth.month] : '-'}
            </div>
          </div>
          <div>
            <div className="font-mono-data text-xs text-[var(--ink-secondary)]">
              {copy.metrics.busiestDay}
            </div>
            <div className="font-display text-3xl sm:text-4xl mt-1">
              {streaks.busiestDay ? formatNumber(streaks.busiestDay.count, locale) : '-'}
            </div>
            {streaks.busiestDay && (
              <div className="font-mono-data text-[11px] text-[var(--ink-secondary)]">
                {formatShortDate(streaks.busiestDay.date, locale)}
              </div>
            )}
          </div>
        </div>
      </div>

      <div>
        <h3 className="font-mono-data text-xs text-[var(--ink-secondary)] mb-4">
          {copy.weekdayTitle.toUpperCase()}
        </h3>
        <div className="grid grid-cols-7 gap-2 sm:gap-4 items-end h-32">
          {streaks.weekdayTotals.map((total, idx) => {
            const pct = Math.max(6, Math.round((total / maxWeekday) * 100));
            const isPeak = total === maxWeekday && total > 0;
            return (
              <div key={idx} className="flex flex-col items-center justify-end h-full gap-1.5">
                <span className="font-mono-data text-[10px] text-[var(--ink-secondary)]">
                  {total > 0 ? formatNumber(total, locale) : '0'}
                </span>
                <div className="w-full max-w-[44px] flex-1 flex items-end">
                  <div
                    className="w-full rounded-t-[3px] transition-all"
                    style={{
                      height: `${pct}%`,
                      backgroundColor: isPeak ? 'var(--accent)' : 'var(--ink-primary)',
                    }}
                  />
                </div>
                <span className="font-mono-data text-[11px] font-medium">
                  {weekdayLabels[idx]}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export const HeatmapChapter: React.FC<ChapterProps> = ({
  report,
  locale,
  copy,
  onOpenTokenModal,
}) => {
  if (!report.streaks || report.calendar.length === 0) {
    return (
      <div className="surface-card rounded-lg p-6 sm:p-8 flex flex-col sm:flex-row items-start justify-between gap-6">
        <div className="max-w-xl">
          <h3 className="font-display text-3xl sm:text-4xl">{copy.streakMissingTitle}</h3>
          <p className="mt-3 text-sm sm:text-base text-[var(--ink-secondary)] leading-relaxed">
            {copy.streakMissingBody}
          </p>
        </div>
        <button type="button" onClick={onOpenTokenModal} className="btn-primary px-5 text-sm shrink-0">
          {copy.connectTokenBtn}
        </button>
      </div>
    );
  }

  const monthLabels = locale === 'id' ? MONTH_LABELS_ID : MONTH_LABELS_EN;
  const maxMonth = Math.max(...report.streaks.monthlyTotals, 1);

  return (
    <div className="space-y-8">
      <div className="surface-card rounded-lg p-4 sm:p-6">
        <ContributionHeatmap
          days={report.calendar}
          year={report.year}
          locale={locale}
          lessLabel={copy.heatmapLess}
          moreLabel={copy.heatmapMore}
        />
      </div>

      <div>
        <h3 className="font-mono-data text-xs text-[var(--ink-secondary)] mb-4">
          {copy.monthlyTitle.toUpperCase()}
        </h3>
        <div className="grid grid-cols-6 sm:grid-cols-12 gap-2 sm:gap-2.5 items-end h-28">
          {report.streaks.monthlyTotals.map((total, idx) => {
            const pct = Math.max(4, Math.round((total / maxMonth) * 100));
            const isPeak = total === maxMonth && total > 0;
            return (
              <div key={idx} className="flex flex-col items-center justify-end h-full gap-1">
                <div className="w-full flex-1 flex items-end">
                  <div
                    className="w-full rounded-t-[2px]"
                    style={{
                      height: `${pct}%`,
                      backgroundColor: isPeak ? 'var(--accent)' : 'var(--heat-3)',
                    }}
                    title={`${monthLabels[idx]}: ${formatNumber(total, locale)}`}
                  />
                </div>
                <span className="font-mono-data text-[10px] text-[var(--ink-secondary)]">
                  {monthLabels[idx]}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export const LanguagesChapter: React.FC<ChapterProps> = ({ report, copy }) => {
  if (report.languages.length === 0) {
    return (
      <div className="surface-card rounded-lg p-6 text-sm text-[var(--ink-secondary)]">
        {copy.noLanguageData}
      </div>
    );
  }

  const totalPct = report.languages.reduce((acc, l) => acc + l.percent, 0) || 1;
  const maxPct = Math.max(...report.languages.map((l) => l.percent), 1);

  return (
    <div className="space-y-6">
      <p className="text-sm text-[var(--ink-secondary)]">{copy.languageSubtitle}</p>

      <div className="flex h-5 w-full overflow-hidden rounded-[3px] border border-[var(--rule-ink)]">
        {report.languages.map((lang) => (
          <div
            key={lang.name}
            style={{
              width: `${(lang.percent / totalPct) * 100}%`,
              backgroundColor: lang.color,
            }}
            title={`${lang.name}: ${lang.percent}%`}
          />
        ))}
      </div>

      <div className="divide-y divide-[var(--rule-light)] border-t border-b border-[var(--rule-light)]">
        {report.languages.map((lang, idx) => (
          <div key={lang.name} className="py-3.5 grid grid-cols-12 gap-3 items-center">
            <div className="col-span-5 sm:col-span-4 flex items-center gap-2.5 min-w-0">
              <span className="font-mono-data text-xs text-[var(--ink-secondary)] w-5 shrink-0">
                0{idx + 1}
              </span>
              <span
                className="w-3 h-3 rounded-[2px] shrink-0"
                style={{ backgroundColor: lang.color }}
                aria-hidden="true"
              />
              <span className="font-semibold text-sm sm:text-base truncate">{lang.name}</span>
            </div>

            <div className="col-span-4 sm:col-span-5">
              <div className="h-2.5 w-full bg-[var(--bg-subtle)] rounded-[2px] overflow-hidden">
                <div
                  className="h-full bar-reveal rounded-[2px]"
                  style={{
                    width: `${(lang.percent / maxPct) * 100}%`,
                    backgroundColor: lang.color,
                  }}
                />
              </div>
            </div>

            <div className="col-span-3 text-right font-mono-data text-xs sm:text-sm">
              <span className="font-semibold text-[var(--ink-primary)]">
                {lang.percent.toFixed(1)}%
              </span>
              <span className="hidden sm:inline text-[var(--ink-secondary)] ml-2">
                ({lang.count} repo)
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export const ProjectsChapter: React.FC<ChapterProps> = ({ report, locale, copy }) => {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
      <div className="lg:col-span-5 space-y-4">
        <h3 className="font-mono-data text-xs text-[var(--ink-secondary)]">
          {copy.categoriesTitle.toUpperCase()}
        </h3>

        {report.categories.length === 0 ? (
          <p className="text-sm text-[var(--ink-secondary)]">{copy.noRepoData}</p>
        ) : (
          <div className="space-y-3">
            {report.categories.map((cat, idx) => (
              <div
                key={cat.id}
                className={`surface-card rounded-md p-4 ${idx === 0 ? 'border-[var(--rule-ink)]' : ''}`}
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-semibold text-base">
                    {locale === 'id' ? cat.labelId : cat.labelEn}
                  </span>
                  <span className="font-mono-data text-xs text-[var(--accent)] font-semibold">
                    {cat.count} repo ({cat.percent}%)
                  </span>
                </div>
                {cat.repos.length > 0 && (
                  <p className="mt-1.5 font-mono-data text-[11px] text-[var(--ink-secondary)] truncate">
                    {cat.repos.join(', ')}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="lg:col-span-7 space-y-4">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="font-mono-data text-xs text-[var(--ink-secondary)]">
            {copy.topReposTitle.toUpperCase()}
          </h3>
          <span className="font-mono-data text-xs text-[var(--ink-secondary)]">
            {formatNumber(report.originalReposCount, locale)} {copy.metrics.originalRepos.toLowerCase()} ·{' '}
            {formatNumber(report.forkedReposCount, locale)} fork
          </span>
        </div>

        {report.topRepos.length === 0 ? (
          <p className="text-sm text-[var(--ink-secondary)]">{copy.noRepoData}</p>
        ) : (
          <div className="divide-y divide-[var(--rule-light)] border-t border-b border-[var(--rule-light)]">
            {report.topRepos.map((repo) => (
              <a
                key={repo.fullName}
                href={repo.htmlUrl}
                target="_blank"
                rel="noreferrer"
                className="block py-4 hover:bg-[var(--bg-subtle)] px-2 -mx-2 rounded-md transition-colors"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="font-mono-data text-sm sm:text-base font-semibold text-[var(--ink-primary)] break-all">
                    {repo.name}
                  </span>
                  <div className="flex items-center gap-3 font-mono-data text-xs text-[var(--ink-secondary)] shrink-0">
                    {repo.commitsInYear !== undefined && repo.commitsInYear > 0 && (
                      <span className="text-[var(--accent)] font-semibold">
                        {formatNumber(repo.commitsInYear, locale)} commit
                      </span>
                    )}
                    <span>{formatNumber(repo.stars, locale)} star</span>
                    {repo.language && <span>{repo.language}</span>}
                  </div>
                </div>
                {repo.description && (
                  <p className="mt-1.5 text-sm text-[var(--ink-secondary)] line-clamp-2">
                    {repo.description}
                  </p>
                )}
              </a>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export const CollabChapter: React.FC<ChapterProps> = ({ report, locale, copy }) => {
  const { collaboration } = report;
  const rows: Array<{ label: string; value: string; note?: string; accent?: boolean }> = [
    {
      label: copy.metrics.prsCreated,
      value: formatNumber(collaboration.prsCreated, locale),
      accent: collaboration.prsCreated > 0,
    },
    {
      label: copy.metrics.issuesCreated,
      value: formatNumber(collaboration.issuesCreated, locale),
    },
    {
      label: copy.metrics.reviewsGiven,
      value:
        collaboration.reviewsGiven !== null
          ? formatNumber(collaboration.reviewsGiven, locale)
          : locale === 'id'
            ? 'Butuh token'
            : 'Token needed',
    },
    {
      label: copy.metrics.commits,
      value:
        collaboration.commits !== null
          ? formatNumber(collaboration.commits, locale)
          : locale === 'id'
            ? 'Butuh token'
            : 'Token needed',
    },
    {
      label: copy.metrics.starsTotal,
      value: formatNumber(collaboration.starsEarnedTotal, locale),
    },
    {
      label: copy.metrics.starsNew,
      value: formatNumber(collaboration.starsOnNewRepos, locale),
    },
    {
      label: copy.metrics.forksTotal,
      value: formatNumber(collaboration.forksTotal, locale),
    },
    {
      label: copy.metrics.reposCreated,
      value: formatNumber(report.reposCreatedInYear.length, locale),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-4 border-t border-l border-[var(--rule-light)]">
        {rows.map((item) => (
          <div
            key={item.label}
            className="p-4 sm:p-6 border-r border-b border-[var(--rule-light)] bg-[var(--bg-surface)]"
          >
            <div className="font-mono-data text-[11px] text-[var(--ink-secondary)]">
              {item.label}
            </div>
            <div
              className={`mt-2 font-display leading-none ${
                item.value.length > 6 ? 'text-2xl sm:text-3xl pt-2 text-[var(--ink-secondary)]' : 'text-4xl sm:text-5xl'
              } ${item.accent ? 'text-[var(--accent)]' : ''}`}
            >
              {item.value}
            </div>
          </div>
        ))}
      </div>

      {report.notices.length > 0 && (
        <div className="space-y-1.5 text-xs font-mono-data text-[var(--ink-secondary)]">
          {report.notices.map((note, idx) => (
            <p key={idx}>* {note}</p>
          ))}
        </div>
      )}
    </div>
  );
};

export const PosterChapter: React.FC<ChapterProps> = ({ report, locale, theme, copy }) => {
  return <PosterPreview report={report} locale={locale} theme={theme} copy={copy} />;
};
