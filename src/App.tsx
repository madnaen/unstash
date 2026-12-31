import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  KeyIcon,
  MoonIcon,
  SunIcon,
  UnstashMark,
} from './components/Icons.tsx';
import {
  CollabChapter,
  HeatmapChapter,
  IntroChapter,
  LanguagesChapter,
  PosterChapter,
  ProjectsChapter,
  StreakChapter,
} from './components/ReportChapters.tsx';
import { TokenModal } from './components/TokenModal.tsx';
import { fetchUnstashReport, GitHubApiError } from './lib/github.ts';
import { COPY } from './lib/i18n.ts';
import type { Locale, Theme, UnstashReport, ViewMode } from './lib/types.ts';

const CURRENT_YEAR = new Date().getFullYear();
const YEAR_OPTIONS = Array.from({ length: 9 }, (_, i) => CURRENT_YEAR - i);
const TOKEN_STORAGE_KEY = 'unstash_gh_token';
const THEME_STORAGE_KEY = 'unstash_theme';
const LOCALE_STORAGE_KEY = 'unstash_locale';

const SAMPLE_PROFILES = ['torvalds', 'gaearon', 'yyx990803'];

export function App() {
  const [locale, setLocale] = useState<Locale>(() => {
    const saved = typeof window !== 'undefined' ? window.localStorage.getItem(LOCALE_STORAGE_KEY) : null;
    return saved === 'en' ? 'en' : 'id';
  });

  const [theme, setTheme] = useState<Theme>(() => {
    const saved = typeof window !== 'undefined' ? window.localStorage.getItem(THEME_STORAGE_KEY) : null;
    if (saved === 'dark' || saved === 'light') return saved;
    return 'light';
  });

  const [token, setToken] = useState<string>(() => {
    return typeof window !== 'undefined' ? (window.sessionStorage.getItem(TOKEN_STORAGE_KEY) ?? '') : '';
  });

  const [tokenModalOpen, setTokenModalOpen] = useState(false);
  const [usernameInput, setUsernameInput] = useState('');
  const [year, setYear] = useState<number>(CURRENT_YEAR);
  const [viewMode, setViewMode] = useState<ViewMode>('story');
  const [chapterIndex, setChapterIndex] = useState(0);

  const [report, setReport] = useState<UnstashReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<GitHubApiError | Error | null>(null);
  const [validationMsg, setValidationMsg] = useState<string | null>(null);

  const initialAutoLoaded = useRef(false);
  const copy = COPY[locale];

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    document.documentElement.lang = locale;
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    window.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', theme === 'dark' ? '#141311' : '#F4F1EA');
    }
  }, [theme, locale]);

  const chapters = useMemo(
    () => [
      { id: 'intro', title: copy.slideTitles.intro, Component: IntroChapter },
      { id: 'streak', title: copy.slideTitles.streak, Component: StreakChapter },
      { id: 'heatmap', title: copy.slideTitles.heatmap, Component: HeatmapChapter },
      { id: 'languages', title: copy.slideTitles.languages, Component: LanguagesChapter },
      { id: 'projects', title: copy.slideTitles.projects, Component: ProjectsChapter },
      { id: 'collab', title: copy.slideTitles.collab, Component: CollabChapter },
      { id: 'poster', title: copy.slideTitles.poster, Component: PosterChapter },
    ],
    [copy]
  );

  const loadProfile = useCallback(
    async (targetUser: string, targetYear: number, activeToken: string) => {
      const trimmed = targetUser.trim();
      if (!trimmed) {
        setValidationMsg(
          locale === 'id'
            ? 'Masukkan username GitHub terlebih dahulu.'
            : 'Please enter a GitHub username first.'
        );
        return;
      }

      setValidationMsg(null);
      setLoading(true);
      setError(null);

      try {
        const data = await fetchUnstashReport({
          username: trimmed,
          year: targetYear,
          token: activeToken,
        });
        setReport(data);
        setChapterIndex(0);
        setUsernameInput(data.username);

        const nextUrl = new URL(window.location.href);
        nextUrl.searchParams.set('u', data.username);
        nextUrl.searchParams.set('y', String(targetYear));
        window.history.replaceState({}, '', nextUrl.toString());
      } catch (err) {
        setReport(null);
        setError(err instanceof Error ? err : new Error(String(err)));
      } finally {
        setLoading(false);
      }
    },
    [locale]
  );

  // Auto-load shared URL (?u=username&y=2026) once on mount.
  useEffect(() => {
    if (initialAutoLoaded.current) return;
    initialAutoLoaded.current = true;
    const params = new URLSearchParams(window.location.search);
    const paramUser = params.get('u');
    const paramYear = Number(params.get('y'));
    if (paramUser) {
      const resolvedYear =
        Number.isInteger(paramYear) && paramYear >= 2008 && paramYear <= CURRENT_YEAR
          ? paramYear
          : CURRENT_YEAR;
      setUsernameInput(paramUser);
      setYear(resolvedYear);
      void loadProfile(paramUser, resolvedYear, token);
    }
  }, [loadProfile, token]);

  // Keyboard chapter navigation in Story mode.
  useEffect(() => {
    if (!report || viewMode !== 'story' || tokenModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'ArrowRight') {
        setChapterIndex((prev) => Math.min(chapters.length - 1, prev + 1));
      } else if (e.key === 'ArrowLeft') {
        setChapterIndex((prev) => Math.max(0, prev - 1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [report, viewMode, tokenModalOpen, chapters.length]);

  const handleSaveToken = (nextToken: string) => {
    setToken(nextToken);
    if (nextToken) {
      window.sessionStorage.setItem(TOKEN_STORAGE_KEY, nextToken);
    } else {
      window.sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    }
    if (report) {
      void loadProfile(report.username, year, nextToken);
    }
  };

  const handleReset = () => {
    setReport(null);
    setError(null);
    setValidationMsg(null);
    setChapterIndex(0);
    const nextUrl = new URL(window.location.href);
    nextUrl.searchParams.delete('u');
    nextUrl.searchParams.delete('y');
    window.history.replaceState({}, '', nextUrl.toString());
  };

  const handleYearChange = (nextYear: number) => {
    setYear(nextYear);
    if (report) {
      void loadProfile(report.username, nextYear, token);
    }
  };

  const ActiveChapter = chapters[chapterIndex];

  return (
    <div className="min-h-[100dvh] flex flex-col">
      <header className="w-full border-b border-[var(--rule-light)] bg-[var(--bg-canvas)]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleReset}
            className="flex items-center gap-2.5 text-left min-h-[44px] bg-transparent border-0 p-0 cursor-pointer text-[var(--ink-primary)]"
          >
            <UnstashMark className="w-6 h-6 shrink-0" />
            <span className="font-display text-2xl sm:text-[26px] leading-none tracking-tight">
              Unstash
            </span>
            <span className="hidden sm:inline font-mono-data text-[11px] text-[var(--ink-secondary)] pl-2 border-l border-[var(--rule-strong)]">
              {copy.brandTag} {year}
            </span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTokenModalOpen(true)}
              className="btn-secondary px-3 sm:px-3.5 text-xs font-mono-data flex items-center gap-1.5"
              aria-label={copy.tokenToggle}
            >
              <KeyIcon className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">
                {token ? copy.tokenActive : copy.tokenToggle}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setLocale((prev) => (prev === 'id' ? 'en' : 'id'))}
              className="btn-secondary w-11 sm:w-auto sm:px-3 text-xs font-mono-data font-semibold"
              aria-label={locale === 'id' ? 'Switch to English' : 'Ganti ke Bahasa Indonesia'}
            >
              {locale === 'id' ? 'EN' : 'ID'}
            </button>

            <button
              type="button"
              onClick={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
              className="btn-secondary w-11 flex items-center justify-center shrink-0"
              aria-label={theme === 'light' ? copy.themeDark : copy.themeLight}
            >
              {theme === 'light' ? <MoonIcon className="w-4 h-4" /> : <SunIcon className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {!report && !loading && !error && (
          <section className="py-4 sm:py-10">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
              <div className="lg:col-span-7">
                <div className="font-mono-data text-xs text-[var(--accent)] font-semibold mb-4">
                  {copy.tagline}={year}
                </div>
                <h1 className="font-display text-[clamp(2.8rem,7vw,5.4rem)] leading-[0.96] tracking-tight">
                  {copy.heroTitleA}
                  <br />
                  <span className="italic">{copy.heroTitleB}</span>
                </h1>
                <p className="mt-6 text-base sm:text-lg leading-relaxed text-[var(--ink-secondary)] max-w-xl">
                  {copy.heroLead}
                </p>

                <form
                  className="mt-8 space-y-3"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void loadProfile(usernameInput, year, token);
                  }}
                >
                  <div className="flex flex-col sm:flex-row gap-3">
                    <div className="flex-1 min-w-0">
                      <label htmlFor="gh-username" className="sr-only">
                        {copy.usernameLabel}
                      </label>
                      <input
                        id="gh-username"
                        type="text"
                        autoCapitalize="none"
                        autoCorrect="off"
                        spellCheck={false}
                        value={usernameInput}
                        onChange={(e) => {
                          setUsernameInput(e.target.value);
                          if (validationMsg) setValidationMsg(null);
                        }}
                        placeholder={copy.usernamePlaceholder}
                        className="input-archival font-mono-data w-full px-4 text-sm sm:text-base"
                      />
                    </div>

                    <div className="sm:w-28 shrink-0">
                      <label htmlFor="gh-year" className="sr-only">
                        {copy.yearLabel}
                      </label>
                      <select
                        id="gh-year"
                        value={year}
                        onChange={(e) => setYear(Number(e.target.value))}
                        className="input-archival font-mono-data w-full pl-3.5 pr-6 text-sm sm:text-base cursor-pointer"
                      >
                        {YEAR_OPTIONS.map((y) => (
                          <option key={y} value={y}>
                            {y}
                          </option>
                        ))}
                      </select>
                    </div>

                    <button type="submit" className="btn-primary px-6 text-sm sm:text-base shrink-0">
                      {copy.submitCta}
                    </button>
                  </div>

                  {validationMsg && (
                    <p className="text-sm text-[var(--accent)] font-medium" role="alert">
                      {validationMsg}
                    </p>
                  )}
                </form>

                <div className="mt-5 flex flex-wrap items-center gap-x-2 gap-y-2 text-xs font-mono-data text-[var(--ink-secondary)]">
                  <span>{locale === 'id' ? 'Coba profil publik:' : 'Try public profiles:'}</span>
                  {SAMPLE_PROFILES.map((sample) => (
                    <button
                      key={sample}
                      type="button"
                      onClick={() => {
                        setUsernameInput(sample);
                        void loadProfile(sample, year, token);
                      }}
                      className="btn-secondary px-3 text-xs font-mono-data"
                    >
                      @{sample}
                    </button>
                  ))}
                </div>
              </div>

              <aside className="lg:col-span-5 keyline-frame p-6 sm:p-7 rounded-lg">
                <div className="flex items-center justify-between border-b border-[var(--rule-light)] pb-3 font-mono-data text-xs">
                  <span className="font-semibold text-[var(--accent)]">
                    {locale === 'id' ? 'ISI ARSIP' : 'ARCHIVE INDEX'}
                  </span>
                  <span className="text-[var(--ink-secondary)]">07 {copy.chapterLabel}</span>
                </div>
                <ol className="mt-3 divide-y divide-[var(--rule-light)]">
                  {chapters.map((ch, idx) => (
                    <li key={ch.id} className="py-2.5 flex items-baseline justify-between gap-3">
                      <span className="font-mono-data text-xs text-[var(--ink-secondary)]">
                        0{idx + 1}
                      </span>
                      <span className="flex-1 text-sm sm:text-base font-medium">{ch.title}</span>
                    </li>
                  ))}
                </ol>
                <div className="mt-4 pt-4 border-t border-[var(--rule-light)] text-xs leading-relaxed text-[var(--ink-secondary)]">
                  {locale === 'id'
                    ? 'Mode publik REST bekerja langsung tanpa login. Tambahkan token opsional kapan saja untuk membuka streak harian 365 hari dan heatmap GraphQL.'
                    : 'Public REST mode works without sign-in. Add an optional token anytime to unlock the 365-day GraphQL streak and heatmap.'}
                </div>
              </aside>
            </div>
          </section>
        )}

        {loading && (
          <section className="py-20 text-center max-w-md mx-auto" role="status" aria-live="polite">
            <div className="font-mono-data text-xs text-[var(--accent)] font-semibold">
              {copy.tagline}={year}
            </div>
            <h2 className="mt-3 font-display text-4xl sm:text-5xl">{copy.loadingLabel}</h2>
            <p className="mt-3 text-sm text-[var(--ink-secondary)] leading-relaxed">
              {copy.loadingSub}
            </p>
            <div className="mt-6 h-[2px] w-48 mx-auto bg-[var(--rule-light)] overflow-hidden">
              <div className="h-full w-1/2 bg-[var(--accent)] bar-reveal" />
            </div>
          </section>
        )}

        {error && !loading && (
          <section className="max-w-xl mx-auto py-12" role="alert">
            <div className="keyline-frame rounded-lg p-6 sm:p-8">
              <div className="font-mono-data text-xs text-[var(--accent)] font-semibold">
                {error instanceof GitHubApiError && error.status ? `HTTP ${error.status}` : 'ERROR'}
              </div>
              <h2 className="mt-2 font-display text-3xl sm:text-4xl">{copy.errorTitle}</h2>
              <p className="mt-3 text-sm sm:text-base text-[var(--ink-secondary)] leading-relaxed">
                {error.message}
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => void loadProfile(usernameInput, year, token)}
                  className="btn-primary px-5 text-sm"
                >
                  {copy.tryAgain}
                </button>
                <button
                  type="button"
                  onClick={() => setTokenModalOpen(true)}
                  className="btn-secondary px-5 text-sm"
                >
                  {copy.connectTokenBtn}
                </button>
                <button type="button" onClick={handleReset} className="btn-secondary px-5 text-sm">
                  {copy.resetSearch}
                </button>
              </div>
            </div>
          </section>
        )}

        {report && !loading && (
          <section className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--rule-light)]">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setViewMode('story')}
                  className={`${viewMode === 'story' ? 'btn-primary' : 'btn-secondary'} px-4 text-xs sm:text-sm`}
                >
                  {copy.modeStory}
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('overview')}
                  className={`${viewMode === 'overview' ? 'btn-primary' : 'btn-secondary'} px-4 text-xs sm:text-sm`}
                >
                  {copy.modeOverview}
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label={copy.yearLabel}
                  value={year}
                  onChange={(e) => handleYearChange(Number(e.target.value))}
                  className="btn-secondary pl-3 pr-5 text-xs sm:text-sm font-mono-data cursor-pointer"
                >
                  {YEAR_OPTIONS.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
                <button type="button" onClick={handleReset} className="btn-secondary px-3.5 text-xs sm:text-sm">
                  {copy.changeUser}
                </button>
              </div>
            </div>

            {viewMode === 'story' ? (
              <div className="keyline-frame rounded-xl p-5 sm:p-7 lg:p-8">
                <div className="flex items-center gap-1.5 mb-6" role="tablist" aria-label="Chapters">
                  {chapters.map((ch, idx) => {
                    const active = idx === chapterIndex;
                    const done = idx < chapterIndex;
                    return (
                      <button
                        key={ch.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        aria-label={`${idx + 1}. ${ch.title}`}
                        onClick={() => setChapterIndex(idx)}
                        className="flex-1 py-2 bg-transparent border-0 cursor-pointer group"
                      >
                        <span
                          className="block h-[4px] w-full rounded-[1px] transition-colors"
                          style={{
                            backgroundColor: active
                              ? 'var(--accent)'
                              : done
                                ? 'var(--ink-primary)'
                                : 'var(--rule-light)',
                          }}
                        />
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-baseline justify-between gap-2 pb-5 mb-7 border-b border-[var(--rule-light)]">
                  <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <span className="font-mono-data text-xs text-[var(--accent)] font-semibold">
                      {copy.chapterLabel} 0{chapterIndex + 1} / 0{chapters.length}
                    </span>
                    <h2 className="font-display text-3xl sm:text-4xl leading-none">
                      {ActiveChapter.title}
                    </h2>
                  </div>
                  <div className="font-mono-data text-xs text-[var(--ink-secondary)]">
                    @{report.username} · {report.year}
                  </div>
                </div>

                <div key={`${report.username}-${report.year}-${ActiveChapter.id}`} className="chapter-enter min-h-[240px]">
                  <ActiveChapter.Component
                    report={report}
                    locale={locale}
                    theme={theme}
                    copy={copy}
                    onOpenTokenModal={() => setTokenModalOpen(true)}
                  />
                </div>

                <div className="mt-6 pt-4 border-t border-[var(--rule-light)] flex items-center justify-between gap-3">
                  <button
                    type="button"
                    disabled={chapterIndex === 0}
                    onClick={() => setChapterIndex((prev) => Math.max(0, prev - 1))}
                    className="btn-secondary px-4 flex items-center gap-1.5 text-sm"
                  >
                    <ChevronLeftIcon className="w-4 h-4" />
                    <span>{copy.prevSlide}</span>
                  </button>

                  <span className="hidden sm:inline font-mono-data text-xs text-[var(--ink-secondary)]">
                    {locale === 'id' ? 'Gunakan panah kiri / kanan' : 'Use left / right arrows'}
                  </span>

                  <button
                    type="button"
                    disabled={chapterIndex === chapters.length - 1}
                    onClick={() => setChapterIndex((prev) => Math.min(chapters.length - 1, prev + 1))}
                    className="btn-primary px-5 flex items-center gap-1.5 text-sm"
                  >
                    <span>{copy.nextSlide}</span>
                    <ChevronRightIcon className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-12 sm:space-y-16">
                {chapters.map((ch, idx) => (
                  <article key={ch.id} className="pb-12 border-b border-[var(--rule-light)] last:border-b-0">
                    <div className="flex items-baseline justify-between gap-3 mb-6">
                      <div>
                        <div className="font-mono-data text-xs text-[var(--accent)] font-semibold">
                          {copy.chapterLabel} 0{idx + 1}
                        </div>
                        <h2 className="font-display text-3xl sm:text-5xl mt-1 leading-none">
                          {ch.title}
                        </h2>
                      </div>
                      <span className="font-mono-data text-xs text-[var(--ink-secondary)]">
                        {report.year}
                      </span>
                    </div>
                    <ch.Component
                      report={report}
                      locale={locale}
                      theme={theme}
                      copy={copy}
                      onOpenTokenModal={() => setTokenModalOpen(true)}
                    />
                  </article>
                ))}
              </div>
            )}
          </section>
        )}
      </main>

      <footer className="w-full border-t border-[var(--rule-light)] mt-auto">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-[var(--ink-secondary)]">
          <p>{copy.footerText}</p>
          <span className="font-mono-data">Unstash · {copy.tagline}={year}</span>
        </div>
      </footer>

      <TokenModal
        open={tokenModalOpen}
        initialToken={token}
        copy={copy}
        onSave={handleSaveToken}
        onClose={() => setTokenModalOpen(false)}
      />
    </div>
  );
}

export default App;
