import type { Locale } from './types.ts';

export interface CopyDict {
  brandTag: string;
  tagline: string;
  heroTitleA: string;
  heroTitleB: string;
  heroLead: string;
  usernameLabel: string;
  usernamePlaceholder: string;
  yearLabel: string;
  submitCta: string;
  loadingLabel: string;
  loadingSub: string;
  tokenToggle: string;
  tokenActive: string;
  tokenModalTitle: string;
  tokenModalDesc: string;
  tokenPlaceholder: string;
  tokenSave: string;
  tokenClear: string;
  tokenNote: string;
  emptyNoticeTitle: string;
  emptyNoticeDesc: string;
  modeStory: string;
  modeOverview: string;
  changeUser: string;
  themeDark: string;
  themeLight: string;
  prevSlide: string;
  nextSlide: string;
  chapterLabel: string;
  sourceGraphql: string;
  sourceRest: string;
  downloadCard: string;
  copyLink: string;
  linkCopied: string;
  exporting: string;
  slideTitles: {
    intro: string;
    streak: string;
    heatmap: string;
    languages: string;
    projects: string;
    collab: string;
    poster: string;
  };
  metrics: {
    contributions: string;
    commits: string;
    longestStreak: string;
    currentStreak: string;
    activeDays: string;
    busiestDay: string;
    busiestMonth: string;
    longestBreak: string;
    daysUnit: string;
    reposCreated: string;
    reposActive: string;
    originalRepos: string;
    forkedRepos: string;
    prsCreated: string;
    issuesCreated: string;
    reviewsGiven: string;
    starsTotal: string;
    starsNew: string;
    forksTotal: string;
    followers: string;
    accountAge: string;
    yearsUnit: string;
  };
  streakMissingTitle: string;
  streakMissingBody: string;
  connectTokenBtn: string;
  heatmapLess: string;
  heatmapMore: string;
  weekdayTitle: string;
  monthlyTitle: string;
  languageSubtitle: string;
  noLanguageData: string;
  categoriesTitle: string;
  topReposTitle: string;
  noRepoData: string;
  posterCaption: string;
  resetSearch: string;
  tryAgain: string;
  errorTitle: string;
  footerText: string;
}

export const COPY: Record<Locale, CopyDict> = {
  id: {
    brandTag: 'EDISI',
    tagline: 'git stash pop --year',
    heroTitleA: 'Buka kembali setahun',
    heroTitleB: 'kode yang kamu bangun.',
    heroLead:
      'Masukkan username GitHub untuk membaca streak, ritme commit, bahasa paling sering dipakai, kategori project, hingga kartu poster siap bagikan.',
    usernameLabel: 'Username GitHub',
    usernamePlaceholder: 'contoh: torvalds',
    yearLabel: 'Tahun',
    submitCta: 'Buka Unstash',
    loadingLabel: 'Membuka arsip GitHub',
    loadingSub: 'Mengumpulkan profil, repositori, bahasa, dan aktivitas tahunan.',
    tokenToggle: 'Token opsional',
    tokenActive: 'GraphQL aktif',
    tokenModalTitle: 'Hubungkan GitHub Token (opsional)',
    tokenModalDesc:
      'Tanpa token, Unstash memakai REST API publik untuk membaca profil, repositori, bahasa, PR, dan issue. Tambahkan token read:user untuk membuka heatmap 365 hari penuh, streak akurat, code review, dan kontribusi repo privat.',
    tokenPlaceholder: 'ghp_... atau github_pat_...',
    tokenSave: 'Simpan untuk sesi ini',
    tokenClear: 'Hapus token',
    tokenNote: 'Token hanya disimpan di sessionStorage browser dan hanya dikirim langsung ke api.github.com.',
    emptyNoticeTitle: 'Belum ada profil yang dibuka',
    emptyNoticeDesc: 'Ketik username GitHub di atas untuk membuat kilas balik tahunanmu.',
    modeStory: 'Mode Cerita',
    modeOverview: 'Ringkasan',
    changeUser: 'Ganti akun',
    themeDark: 'Mode gelap',
    themeLight: 'Mode terang',
    prevSlide: 'Sebelumnya',
    nextSlide: 'Berikutnya',
    chapterLabel: 'BAB',
    sourceGraphql: 'GraphQL penuh',
    sourceRest: 'REST publik',
    downloadCard: 'Unduh kartu PNG',
    copyLink: 'Salin tautan',
    linkCopied: 'Tautan disalin',
    exporting: 'Membuat PNG...',
    slideTitles: {
      intro: 'Sampul Tahun',
      streak: 'Streak & Konsistensi',
      heatmap: 'Ritme 365 Hari',
      languages: 'Bahasa Utama',
      projects: 'Pola & Project',
      collab: 'Kolaborasi & Dampak',
      poster: 'Persona & Kartu',
    },
    metrics: {
      contributions: 'Total kontribusi',
      commits: 'Commit',
      longestStreak: 'Streak terpanjang',
      currentStreak: 'Streak terakhir',
      activeDays: 'Hari aktif',
      busiestDay: 'Hari tersibuk',
      busiestMonth: 'Bulan tersibuk',
      longestBreak: 'Jeda terlama',
      daysUnit: 'hari',
      reposCreated: 'Repo baru dibuat',
      reposActive: 'Repo aktif',
      originalRepos: 'Repo orisinal',
      forkedRepos: 'Fork',
      prsCreated: 'Pull Request',
      issuesCreated: 'Issue dibuka',
      reviewsGiven: 'Code Review',
      starsTotal: 'Total star',
      starsNew: 'Star repo baru',
      forksTotal: 'Total fork',
      followers: 'Follower',
      accountAge: 'Usia akun',
      yearsUnit: 'tahun',
    },
    streakMissingTitle: 'Streak harian membutuhkan GitHub token',
    streakMissingBody:
      'REST API publik GitHub tidak menyediakan riwayat harian 365 hari. Hubungkan token read:user sementara untuk membuka streak akurat, heatmap penuh, dan grafik hari tersibuk.',
    connectTokenBtn: 'Hubungkan token',
    heatmapLess: 'Sepi',
    heatmapMore: 'Padat',
    weekdayTitle: 'Pola hari produktif',
    monthlyTitle: 'Distribusi per bulan',
    languageSubtitle: 'Dihitung dari repositori aktif dan bobot commit (bila tersedia).',
    noLanguageData: 'Belum ada bahasa pemrograman terdeteksi pada repositori publik tahun ini.',
    categoriesTitle: 'Tipe project yang paling sering dibangun',
    topReposTitle: 'Repositori paling menonjol',
    noRepoData: 'Tidak ada repositori publik yang ditemukan pada rentang tahun ini.',
    posterCaption: 'Siap dibagikan ke X, Threads, atau Instagram.',
    resetSearch: 'Cari akun lain',
    tryAgain: 'Coba lagi',
    errorTitle: 'Gagal membuka profil',
    footerText: 'Unstash membaca data langsung dari API resmi GitHub. Tidak ada data disimpan di server.',
  },
  en: {
    brandTag: 'ISSUE',
    tagline: 'git stash pop --year',
    heroTitleA: 'Pop open a year',
    heroTitleB: 'of what you shipped.',
    heroLead:
      'Enter any GitHub username to inspect streaks, commit rhythm, top languages, project patterns, and export a crisp PNG summary card.',
    usernameLabel: 'GitHub Username',
    usernamePlaceholder: 'e.g. torvalds',
    yearLabel: 'Year',
    submitCta: 'Open Unstash',
    loadingLabel: 'Opening GitHub archive',
    loadingSub: 'Gathering profile, repositories, languages, and yearly activity.',
    tokenToggle: 'Optional token',
    tokenActive: 'GraphQL active',
    tokenModalTitle: 'Connect GitHub Token (optional)',
    tokenModalDesc:
      'Without a token, Unstash uses the public REST API for profile, repositories, languages, PRs, and issues. Add a read:user token to unlock the full 365-day heatmap, exact streaks, reviews, and private contributions.',
    tokenPlaceholder: 'ghp_... or github_pat_...',
    tokenSave: 'Save for this session',
    tokenClear: 'Clear token',
    tokenNote: 'Your token stays in browser sessionStorage and is only sent directly to api.github.com.',
    emptyNoticeTitle: 'No profile opened yet',
    emptyNoticeDesc: 'Enter a GitHub username above to generate your yearly archive.',
    modeStory: 'Story Mode',
    modeOverview: 'Overview',
    changeUser: 'Switch user',
    themeDark: 'Dark mode',
    themeLight: 'Light mode',
    prevSlide: 'Previous',
    nextSlide: 'Next',
    chapterLabel: 'CH',
    sourceGraphql: 'Full GraphQL',
    sourceRest: 'Public REST',
    downloadCard: 'Download PNG card',
    copyLink: 'Copy link',
    linkCopied: 'Link copied',
    exporting: 'Rendering PNG...',
    slideTitles: {
      intro: 'Year Cover',
      streak: 'Streaks & Rhythm',
      heatmap: '365-Day Strip',
      languages: 'Core Languages',
      projects: 'Build Patterns',
      collab: 'Collab & Reach',
      poster: 'Persona & Poster',
    },
    metrics: {
      contributions: 'Total contributions',
      commits: 'Commits',
      longestStreak: 'Longest streak',
      currentStreak: 'Recent streak',
      activeDays: 'Active days',
      busiestDay: 'Busiest day',
      busiestMonth: 'Busiest month',
      longestBreak: 'Longest break',
      daysUnit: 'days',
      reposCreated: 'New repos created',
      reposActive: 'Active repos',
      originalRepos: 'Original repos',
      forkedRepos: 'Forks',
      prsCreated: 'Pull Requests',
      issuesCreated: 'Issues opened',
      reviewsGiven: 'Code Reviews',
      starsTotal: 'Total stars',
      starsNew: 'Stars on new repos',
      forksTotal: 'Total forks',
      followers: 'Followers',
      accountAge: 'Account age',
      yearsUnit: 'years',
    },
    streakMissingTitle: 'Daily streaks need a GitHub token',
    streakMissingBody:
      'GitHub public REST endpoints do not expose the full 365-day calendar. Connect a temporary read:user token to unlock exact streaks, full heatmap, and weekday patterns.',
    connectTokenBtn: 'Connect token',
    heatmapLess: 'Quiet',
    heatmapMore: 'Busy',
    weekdayTitle: 'Activity by weekday',
    monthlyTitle: 'Monthly pace',
    languageSubtitle: 'Weighted across active repositories and commit activity (when available).',
    noLanguageData: 'No primary languages detected on public repositories for this period.',
    categoriesTitle: 'What you built most often',
    topReposTitle: 'Standout repositories',
    noRepoData: 'No public repositories found for this year.',
    posterCaption: 'Ready to post on X, Threads, or Instagram.',
    resetSearch: 'Check another user',
    tryAgain: 'Try again',
    errorTitle: 'Could not open profile',
    footerText: 'Unstash reads directly from the official GitHub API. No profile data is stored on any server.',
  },
};
