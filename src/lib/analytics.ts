import type {
  CategoryStat,
  ContributionDay,
  GitHubRepoSummary,
  LanguageStat,
  PersonaResult,
  StreakStats,
} from './types.ts';
import { getLanguageColor } from './languageColors.ts';

export const MONTH_LABELS_EN = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

export const MONTH_LABELS_ID = [
  'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
  'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des',
];

export const WEEKDAY_LABELS_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const WEEKDAY_LABELS_ID = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

function daysBetweenUTC(a: string, b: string): number {
  const msA = Date.parse(`${a}T00:00:00Z`);
  const msB = Date.parse(`${b}T00:00:00Z`);
  return Math.round((msB - msA) / 86_400_000);
}

export function computeStreaks(days: ContributionDay[], year: number): StreakStats {
  const sorted = [...days].sort((a, b) => a.date.localeCompare(b.date));
  const weekdayTotals = [0, 0, 0, 0, 0, 0, 0];
  const monthlyTotals = new Array<number>(12).fill(0);

  let activeDays = 0;
  let longestStreak = 0;
  let longestStart: string | null = null;
  let longestEnd: string | null = null;

  let runLen = 0;
  let runStart: string | null = null;
  let prevDate: string | null = null;

  let longestBreak = 0;
  let breakLen = 0;

  let busiestDay: { date: string; count: number } | null = null;

  for (const day of sorted) {
    const dt = new Date(`${day.date}T00:00:00Z`);
    const month = dt.getUTCMonth();
    const weekday = dt.getUTCDay();

    if (dt.getUTCFullYear() === year) {
      monthlyTotals[month] += day.count;
      weekdayTotals[weekday] += day.count;
    }

    if (day.count > 0) {
      activeDays += 1;
      if (breakLen > longestBreak) longestBreak = breakLen;
      breakLen = 0;

      if (!busiestDay || day.count > busiestDay.count) {
        busiestDay = { date: day.date, count: day.count };
      }

      const isConsecutive = prevDate !== null && daysBetweenUTC(prevDate, day.date) === 1;
      if (runLen > 0 && isConsecutive) {
        runLen += 1;
      } else {
        runLen = 1;
        runStart = day.date;
      }
      if (runLen > longestStreak) {
        longestStreak = runLen;
        longestStart = runStart;
        longestEnd = day.date;
      }
      prevDate = day.date;
    } else {
      breakLen += 1;
      runLen = 0;
      runStart = null;
      prevDate = null;
    }
  }

  if (breakLen > longestBreak) longestBreak = breakLen;

  // Current streak walks backwards from the latest active day in range (allowing today to be 0).
  let currentStreak = 0;
  let currentStart: string | null = null;
  let currentEnd: string | null = null;

  if (sorted.length > 0) {
    let idx = sorted.length - 1;
    if (sorted[idx].count === 0 && idx > 0 && sorted[idx - 1].count > 0) {
      idx -= 1;
    }
    while (idx >= 0 && sorted[idx].count > 0) {
      if (currentEnd === null) {
        currentEnd = sorted[idx].date;
        currentStart = sorted[idx].date;
        currentStreak = 1;
      } else if (currentStart && daysBetweenUTC(sorted[idx].date, currentStart) === 1) {
        currentStart = sorted[idx].date;
        currentStreak += 1;
      } else {
        break;
      }
      idx -= 1;
    }
  }

  let busiestMonthIdx = 0;
  for (let i = 1; i < 12; i += 1) {
    if (monthlyTotals[i] > monthlyTotals[busiestMonthIdx]) {
      busiestMonthIdx = i;
    }
  }
  const busiestMonth =
    monthlyTotals[busiestMonthIdx] > 0
      ? {
          month: busiestMonthIdx,
          label: MONTH_LABELS_EN[busiestMonthIdx],
          count: monthlyTotals[busiestMonthIdx],
        }
      : null;

  const totalDays = sorted.length;
  return {
    longestStreak,
    longestStart,
    longestEnd,
    currentStreak,
    currentStart,
    currentEnd,
    activeDays,
    totalDays,
    activeRatio: totalDays > 0 ? activeDays / totalDays : 0,
    busiestDay,
    busiestMonth,
    weekdayTotals,
    monthlyTotals,
    longestBreak,
  };
}

export function computeLanguageStats(repos: GitHubRepoSummary[]): LanguageStat[] {
  const counts = new Map<string, { count: number; weight: number }>();
  let totalWeight = 0;

  for (const repo of repos) {
    if (!repo.language) continue;
    const prev = counts.get(repo.language) ?? { count: 0, weight: 0 };
    // Combine repository count with commit activity (when known) or log-scaled size for fairer share.
    const commitFactor = repo.commitsInYear && repo.commitsInYear > 0 ? Math.min(repo.commitsInYear, 400) / 10 : 0;
    const weight = 1 + commitFactor + (repo.isFork ? 0 : 0.4);
    counts.set(repo.language, { count: prev.count + 1, weight: prev.weight + weight });
    totalWeight += weight;
  }

  return Array.from(counts.entries())
    .map(([name, data]) => ({
      name,
      color: getLanguageColor(name),
      count: data.count,
      weight: data.weight,
      percent: totalWeight > 0 ? Math.round((data.weight / totalWeight) * 1000) / 10 : 0,
    }))
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 7);
}

interface CategoryRule {
  id: string;
  labelId: string;
  labelEn: string;
  keywords: string[];
  languages?: string[];
}

const CATEGORY_RULES: CategoryRule[] = [
  {
    id: 'ai',
    labelId: 'AI & Otomasi',
    labelEn: 'AI & Automation',
    keywords: ['ai', 'llm', 'agent', 'gpt', 'mcp', 'rag', 'ml', 'model', 'gemini', 'claude', 'openai', 'bot', 'prompt'],
  },
  {
    id: 'cli',
    labelId: 'CLI & Developer Tool',
    labelEn: 'CLI & Dev Tools',
    keywords: ['cli', 'tui', 'terminal', 'tool', 'grep', 'diff', 'lint', 'checker', 'scanner', 'sdk', 'plugin', 'extension', 'mcp', 'devtools'],
    languages: ['Rust', 'Go', 'Shell', 'C'],
  },
  {
    id: 'web',
    labelId: 'Web & Frontend',
    labelEn: 'Web & Frontend',
    keywords: ['web', 'app', 'site', 'landing', 'dashboard', 'astro', 'next', 'react', 'vue', 'svelte', 'tailwind', 'portfolio', 'blog', 'docs'],
    languages: ['TypeScript', 'JavaScript', 'HTML', 'CSS', 'Astro', 'Vue', 'Svelte'],
  },
  {
    id: 'mobile',
    labelId: 'Mobile & Cross-Platform',
    labelEn: 'Mobile & Cross-Platform',
    keywords: ['flutter', 'android', 'ios', 'swift', 'kotlin', 'react-native', 'expo', 'mobile'],
    languages: ['Dart', 'Swift', 'Kotlin'],
  },
  {
    id: 'backend',
    labelId: 'API & Infrastruktur',
    labelEn: 'API & Infrastructure',
    keywords: ['api', 'server', 'worker', 'cloudflare', 'docker', 'k8s', 'infra', 'backend', 'database', 'sql', 'postgres', 'auth', 'webhook'],
    languages: ['Go', 'PHP', 'Java', 'C#', 'Dockerfile'],
  },
  {
    id: 'design',
    labelId: 'UI, Tema & Aset',
    labelEn: 'UI, Themes & Assets',
    keywords: ['theme', 'font', 'icon', 'ui', 'design', 'palette', 'zed', 'vscode', 'css'],
  },
  {
    id: 'hardware',
    labelId: 'Hardware & Sistem',
    labelEn: 'Hardware & Systems',
    keywords: ['firmware', 'esp32', 'arduino', 'cad', 'pcb', 'iot', 'embedded', 'hardware', 'kernel', 'gpu', 'wgpu'],
  },
  {
    id: 'community',
    labelId: 'Komunitas & Konten',
    labelEn: 'Community & Content',
    keywords: ['awesome', 'guide', 'notes', 'journal', 'wiki', 'open-source', 'karawang', 'community', 'book', 'course'],
  },
];

export function computeCategories(repos: GitHubRepoSummary[]): CategoryStat[] {
  const buckets = new Map<string, { rule: CategoryRule; repos: string[] }>();

  for (const repo of repos) {
    const text = `${repo.name} ${repo.description ?? ''} ${repo.topics.join(' ')}`.toLowerCase();
    let bestRule: CategoryRule | null = null;
    let bestScore = 0;

    for (const rule of CATEGORY_RULES) {
      let score = 0;
      for (const kw of rule.keywords) {
        if (text.includes(kw)) score += 2;
      }
      if (repo.language && rule.languages?.includes(repo.language)) {
        score += 0.8;
      }
      if (score > bestScore) {
        bestScore = score;
        bestRule = rule;
      }
    }

    if (bestRule && bestScore >= 1.5) {
      const existing = buckets.get(bestRule.id) ?? { rule: bestRule, repos: [] };
      existing.repos.push(repo.name);
      buckets.set(bestRule.id, existing);
    } else {
      const fallbackRule: CategoryRule = {
        id: 'experiments',
        labelId: 'Eksperimen & Lainnya',
        labelEn: 'Experiments & Other',
        keywords: [],
      };
      const existing = buckets.get(fallbackRule.id) ?? { rule: fallbackRule, repos: [] };
      existing.repos.push(repo.name);
      buckets.set(fallbackRule.id, existing);
    }
  }

  const total = Math.max(repos.length, 1);
  return Array.from(buckets.values())
    .map((b) => ({
      id: b.rule.id,
      labelId: b.rule.labelId,
      labelEn: b.rule.labelEn,
      count: b.repos.length,
      percent: Math.round((b.repos.length / total) * 100),
      repos: b.repos.slice(0, 4),
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);
}

export function determinePersona(params: {
  streaks: StreakStats | null;
  languages: LanguageStat[];
  reposCreatedCount: number;
  prsCreated: number;
  starsEarnedTotal: number;
  totalContributions: number | null;
  weekdayTotals: number[] | null;
}): PersonaResult {
  const { streaks, languages, reposCreatedCount, prsCreated, starsEarnedTotal, weekdayTotals } = params;

  if (streaks && streaks.longestStreak >= 60) {
    return {
      id: 'streak-machine',
      titleId: 'Penjaga Api Commit',
      titleEn: 'The Streak Keeper',
      taglineId: 'Konsistensi adalah superpower utamamu tahun ini.',
      taglineEn: 'Consistency carried your whole year forward.',
      reasonId: `Streak terpanjang ${streaks.longestStreak} hari berturut-turut.`,
      reasonEn: `Longest streak of ${streaks.longestStreak} consecutive days.`,
    };
  }

  if (weekdayTotals) {
    const weekend = weekdayTotals[0] + weekdayTotals[6];
    const total = weekdayTotals.reduce((a, b) => a + b, 0);
    if (total > 0 && weekend / total >= 0.36) {
      return {
        id: 'weekend-builder',
        titleId: 'Arsitek Akhir Pekan',
        titleEn: 'The Weekend Builder',
        taglineId: 'Saat orang lain libur, repo barumu justru lahir.',
        taglineEn: 'When everyone clocks out, your branches wake up.',
        reasonId: `${Math.round((weekend / total) * 100)}% kontribusi terjadi di Sabtu dan Minggu.`,
        reasonEn: `${Math.round((weekend / total) * 100)}% of contributions landed on weekends.`,
      };
    }
  }

  if (reposCreatedCount >= 18) {
    return {
      id: 'shipper',
      titleId: 'Pabrik Prototipe',
      titleEn: 'The Rapid Shipper',
      taglineId: 'Ide jarang cuma diam di kepala: selalu langsung jadi repo.',
      taglineEn: 'Ideas rarely stay in notes: they turn straight into repos.',
      reasonId: `${reposCreatedCount} repositori baru dibuat sepanjang tahun.`,
      reasonEn: `${reposCreatedCount} new repositories created this year.`,
    };
  }

  if (prsCreated >= 25) {
    return {
      id: 'collaborator',
      titleId: 'Penggerak Pull Request',
      titleEn: 'The PR Engine',
      taglineId: 'Kamu membangun bareng orang lain lewat review dan merge.',
      taglineEn: 'You build in public through branches, reviews, and merges.',
      reasonId: `${prsCreated} pull request dibuka selama tahun ini.`,
      reasonEn: `${prsCreated} pull requests opened this year.`,
    };
  }

  if (languages.length >= 5) {
    return {
      id: 'polyglot',
      titleId: 'Poliglot Kode',
      titleEn: 'The Polyglot',
      taglineId: 'Tidak terkunci di satu ekosistem: alat mengikuti masalah.',
      taglineEn: 'Never locked to one stack: the tool follows the problem.',
      reasonId: `Aktif menulis di ${languages.length}+ bahasa pemrograman.`,
      reasonEn: `Active across ${languages.length}+ programming languages.`,
    };
  }

  if (starsEarnedTotal >= 50) {
    return {
      id: 'craftsman',
      titleId: 'Pembuat Bintang',
      titleEn: 'The Signal Builder',
      taglineId: 'Sedikit demi sedikit, karya yang rapi selalu menemukan pembacanya.',
      taglineEn: 'Clear craft quietly attracts stars and real users.',
      reasonId: `Total ${starsEarnedTotal} star pada repositori publikmu.`,
      reasonEn: `${starsEarnedTotal} total stars across your public repositories.`,
    };
  }

  return {
    id: 'quiet-builder',
    titleId: 'Pembangun Senyap',
    titleEn: 'The Quiet Builder',
    taglineId: 'Fokus merapikan kode, satu commit dalam satu waktu.',
    taglineEn: 'Steady shipping, one focused commit at a time.',
    reasonId: 'Ritme kerja terjaga sepanjang proyek aktif tahun ini.',
    reasonEn: 'Steady momentum across active projects this year.',
  };
}

export function formatNumber(value: number, locale: 'id' | 'en'): string {
  return new Intl.NumberFormat(locale === 'id' ? 'id-ID' : 'en-US').format(value);
}

export function formatShortDate(dateStr: string | null, locale: 'id' | 'en'): string {
  if (!dateStr) return '';
  const dt = new Date(`${dateStr}T00:00:00Z`);
  if (Number.isNaN(dt.getTime())) return dateStr;
  return new Intl.DateTimeFormat(locale === 'id' ? 'id-ID' : 'en-US', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(dt);
}
