import React, { useState } from 'react';
import { formatNumber } from '../lib/analytics.ts';
import { downloadPosterPng } from '../lib/exportCard.ts';
import type { CopyDict } from '../lib/i18n.ts';
import type { Locale, Theme, UnstashReport } from '../lib/types.ts';
import { DownloadIcon } from './Icons.tsx';

interface PosterPreviewProps {
  report: UnstashReport;
  locale: Locale;
  theme: Theme;
  copy: CopyDict;
}

export const PosterPreview: React.FC<PosterPreviewProps> = ({
  report,
  locale,
  theme,
  copy,
}) => {
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const handleDownload = async () => {
    setExporting(true);
    setExportError(null);
    try {
      await downloadPosterPng(report, locale, theme);
    } catch {
      setExportError(
        locale === 'id'
          ? 'Gagal membuat file PNG. Coba ulangi beberapa saat lagi.'
          : 'Failed to render PNG. Please try again.'
      );
    } finally {
      setExporting(false);
    }
  };

  const handleCopyLink = async () => {
    const shareUrl = `${window.location.origin}${window.location.pathname}?u=${encodeURIComponent(report.username)}&y=${report.year}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setExportError(shareUrl);
    }
  };

  const personaTitle = locale === 'id' ? report.persona.titleId : report.persona.titleEn;
  const personaTagline = locale === 'id' ? report.persona.taglineId : report.persona.taglineEn;
  const totalPct = report.languages.reduce((acc, l) => acc + l.percent, 0) || 1;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      <div className="lg:col-span-7">
        <div className="keyline-frame poster-elevation p-6 sm:p-8 max-w-[520px] mx-auto lg:mx-0">
          <div className="flex items-center justify-between gap-2 pb-4 border-b border-[var(--rule-light)] font-mono-data text-xs">
            <span className="font-semibold text-[var(--accent)]">
              UNSTASH / VOL. {report.year}
            </span>
            <span className="text-[var(--ink-secondary)]">@{report.username}</span>
          </div>

          <div className="flex items-center gap-4 pt-5">
            <img
              src={report.profile.avatarUrl}
              alt={report.profile.name || report.username}
              className="w-14 h-14 sm:w-16 sm:h-16 rounded-md object-cover border border-[var(--rule-ink)] shrink-0"
            />
            <div className="min-w-0">
              <div className="font-display text-3xl sm:text-4xl leading-none truncate">
                {report.profile.name || report.username}
              </div>
              <div className="mt-1.5 font-mono-data text-xs text-[var(--ink-secondary)] truncate">
                github.com/{report.username}
              </div>
            </div>
          </div>

          <div className="mt-6">
            <div className="font-mono-data text-[11px] font-semibold text-[var(--accent)]">
              {locale === 'id' ? 'PERSONA TAHUN INI' : 'YEAR PERSONA'}
            </div>
            <h3 className="mt-1 font-display text-4xl sm:text-5xl leading-[1.02]">
              {personaTitle}
            </h3>
            <p className="mt-2 text-sm text-[var(--ink-secondary)] leading-relaxed">
              {personaTagline}
            </p>
          </div>

          <div className="mt-6 grid grid-cols-2 border-t border-b border-[var(--rule-ink)]">
            <div className="py-4 pr-4 border-r border-b border-[var(--rule-light)]">
              <div className="font-mono-data text-[10px] text-[var(--ink-secondary)]">
                {report.totalContributions !== null
                  ? copy.metrics.contributions.toUpperCase()
                  : copy.metrics.starsTotal.toUpperCase()}
              </div>
              <div className="mt-1 font-display text-4xl leading-none text-[var(--accent)]">
                {report.totalContributions !== null
                  ? formatNumber(report.totalContributions, locale)
                  : formatNumber(report.collaboration.starsEarnedTotal, locale)}
              </div>
            </div>
            <div className="py-4 pl-4 border-b border-[var(--rule-light)]">
              <div className="font-mono-data text-[10px] text-[var(--ink-secondary)]">
                {report.streaks
                  ? copy.metrics.longestStreak.toUpperCase()
                  : copy.metrics.reposActive.toUpperCase()}
              </div>
              <div className="mt-1 font-display text-4xl leading-none">
                {report.streaks
                  ? `${formatNumber(report.streaks.longestStreak, locale)} ${locale === 'id' ? 'hr' : 'd'}`
                  : formatNumber(report.reposActiveInYear.length, locale)}
              </div>
            </div>
            <div className="py-4 pr-4 border-r border-[var(--rule-light)]">
              <div className="font-mono-data text-[10px] text-[var(--ink-secondary)]">
                {copy.metrics.reposCreated.toUpperCase()}
              </div>
              <div className="mt-1 font-display text-4xl leading-none">
                {formatNumber(report.reposCreatedInYear.length, locale)}
              </div>
            </div>
            <div className="py-4 pl-4">
              <div className="font-mono-data text-[10px] text-[var(--ink-secondary)]">
                PR & ISSUE
              </div>
              <div className="mt-1 font-display text-4xl leading-none">
                {formatNumber(
                  report.collaboration.prsCreated + report.collaboration.issuesCreated,
                  locale
                )}
              </div>
            </div>
          </div>

          {report.languages.length > 0 && (
            <div className="mt-5">
              <div className="flex h-3 w-full overflow-hidden rounded-[2px]">
                {report.languages.slice(0, 6).map((lang) => (
                  <div
                    key={lang.name}
                    style={{
                      width: `${(lang.percent / totalPct) * 100}%`,
                      backgroundColor: lang.color,
                    }}
                    title={`${lang.name} ${lang.percent}%`}
                  />
                ))}
              </div>
              <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1.5 font-mono-data text-[11px] text-[var(--ink-secondary)]">
                {report.languages.slice(0, 4).map((lang) => (
                  <span key={lang.name} className="inline-flex items-center gap-1.5">
                    <span
                      className="w-2 h-2 rounded-[2px]"
                      style={{ backgroundColor: lang.color }}
                      aria-hidden="true"
                    />
                    <span className="text-[var(--ink-primary)]">{lang.name}</span>
                    <span>{Math.round(lang.percent)}%</span>
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="mt-6 pt-4 border-t border-[var(--rule-ink)] flex items-center justify-between gap-2">
            <span className="font-display text-xl">Unstash</span>
            <span className="font-mono-data text-[11px] text-[var(--ink-secondary)]">
              git stash pop --year={report.year}
            </span>
          </div>
        </div>
      </div>

      <div className="lg:col-span-5 flex flex-col gap-5">
        <div>
          <div className="font-mono-data text-xs text-[var(--accent)] font-semibold">
            1080 × 1350 PNG
          </div>
          <h3 className="mt-2 font-display text-4xl sm:text-5xl leading-[1.04]">
            {personaTitle}
          </h3>
          <p className="mt-3 text-base leading-relaxed text-[var(--ink-secondary)]">
            {locale === 'id' ? report.persona.reasonId : report.persona.reasonEn}
          </p>
          <p className="mt-2 text-sm text-[var(--ink-secondary)]">{copy.posterCaption}</p>
        </div>

        <div className="flex flex-col sm:flex-row lg:flex-col gap-3">
          <button
            type="button"
            onClick={handleDownload}
            disabled={exporting}
            className="btn-primary px-5 flex items-center justify-center gap-2 text-sm sm:text-base"
          >
            <DownloadIcon className="w-4 h-4" />
            <span>{exporting ? copy.exporting : copy.downloadCard}</span>
          </button>

          <button
            type="button"
            onClick={handleCopyLink}
            className="btn-secondary px-5 text-sm sm:text-base"
          >
            {copied ? copy.linkCopied : copy.copyLink}
          </button>
        </div>

        {exportError && (
          <p className="text-xs font-mono-data text-[var(--accent)] break-all" role="alert">
            {exportError}
          </p>
        )}

        <div className="pt-4 border-t border-[var(--rule-light)] text-xs text-[var(--ink-secondary)] leading-relaxed">
          {locale === 'id'
            ? 'Catatan: tema kartu PNG otomatis mengikuti mode terang/gelap yang sedang aktif.'
            : 'Note: PNG poster colors match your active light or dark theme.'}
        </div>
      </div>
    </div>
  );
};
