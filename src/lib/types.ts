export type Locale = 'id' | 'en';
export type Theme = 'light' | 'dark';
export type ViewMode = 'story' | 'overview';
export type DataSourceMode = 'graphql' | 'rest';

export interface GitHubUserProfile {
  login: string;
  name: string | null;
  avatarUrl: string;
  bio: string | null;
  company: string | null;
  location: string | null;
  blog: string | null;
  followers: number;
  following: number;
  publicRepos: number;
  createdAt: string;
  htmlUrl: string;
}

export interface GitHubRepoSummary {
  name: string;
  fullName: string;
  htmlUrl: string;
  description: string | null;
  language: string | null;
  topics: string[];
  stars: number;
  forks: number;
  openIssues: number;
  sizeKb: number;
  isFork: boolean;
  isPrivate: boolean;
  createdAt: string;
  pushedAt: string;
  updatedAt: string;
  defaultBranch: string;
  commitsInYear?: number;
}

export interface ContributionDay {
  date: string; // YYYY-MM-DD
  count: number;
  level: 0 | 1 | 2 | 3 | 4;
}

export interface StreakStats {
  longestStreak: number;
  longestStart: string | null;
  longestEnd: string | null;
  currentStreak: number;
  currentStart: string | null;
  currentEnd: string | null;
  activeDays: number;
  totalDays: number;
  activeRatio: number; // 0..1
  busiestDay: { date: string; count: number } | null;
  busiestMonth: { month: number; label: string; count: number } | null;
  weekdayTotals: number[]; // index 0 = Sun .. 6 = Sat
  monthlyTotals: number[]; // index 0 = Jan .. 11 = Dec
  longestBreak: number;
}

export interface LanguageStat {
  name: string;
  color: string;
  count: number;
  weight: number;
  percent: number;
}

export interface CategoryStat {
  id: string;
  labelId: string;
  labelEn: string;
  count: number;
  percent: number;
  repos: string[];
}

export interface CollaborationStats {
  commits: number | null;
  prsCreated: number;
  issuesCreated: number;
  reviewsGiven: number | null;
  starsEarnedTotal: number;
  starsOnNewRepos: number;
  forksTotal: number;
  restrictedContributions: number;
  reposContributedTo: number | null;
}

export interface PersonaResult {
  id: string;
  titleId: string;
  titleEn: string;
  taglineId: string;
  taglineEn: string;
  reasonId: string;
  reasonEn: string;
}

export interface UnstashReport {
  username: string;
  year: number;
  generatedAt: string;
  dataSource: DataSourceMode;
  includesPrivate: boolean;
  profile: GitHubUserProfile;
  totalContributions: number | null;
  calendar: ContributionDay[];
  streaks: StreakStats | null;
  reposCreatedInYear: GitHubRepoSummary[];
  reposActiveInYear: GitHubRepoSummary[];
  topRepos: GitHubRepoSummary[];
  totalOwnedRepos: number;
  originalReposCount: number;
  forkedReposCount: number;
  languages: LanguageStat[];
  categories: CategoryStat[];
  collaboration: CollaborationStats;
  persona: PersonaResult;
  notices: string[];
  accountAgeYears: number;
}
