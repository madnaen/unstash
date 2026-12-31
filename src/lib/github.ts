import {
  computeCategories,
  computeLanguageStats,
  computeStreaks,
  determinePersona,
} from './analytics.ts';
import type {
  ContributionDay,
  GitHubRepoSummary,
  GitHubUserProfile,
  UnstashReport,
} from './types.ts';

export class GitHubApiError extends Error {
  status: number;
  code: 'not_found' | 'rate_limit' | 'unauthorized' | 'network' | 'unknown';

  constructor(
    message: string,
    status: number,
    code: 'not_found' | 'rate_limit' | 'unauthorized' | 'network' | 'unknown'
  ) {
    super(message);
    this.name = 'GitHubApiError';
    this.status = status;
    this.code = code;
  }
}

interface RawRestUser {
  login: string;
  name: string | null;
  avatar_url: string;
  bio: string | null;
  company: string | null;
  location: string | null;
  blog: string | null;
  followers: number;
  following: number;
  public_repos: number;
  created_at: string;
  html_url: string;
}

interface RawRestRepo {
  name: string;
  full_name: string;
  html_url: string;
  description: string | null;
  language: string | null;
  topics?: string[];
  stargazers_count: number;
  forks_count: number;
  open_issues_count: number;
  size: number;
  fork: boolean;
  private: boolean;
  created_at: string;
  pushed_at: string;
  updated_at: string;
  default_branch: string;
}

const CONTRIBUTION_LEVEL_MAP: Record<string, 0 | 1 | 2 | 3 | 4> = {
  NONE: 0,
  FIRST_QUARTILE: 1,
  SECOND_QUARTILE: 2,
  THIRD_QUARTILE: 3,
  FOURTH_QUARTILE: 4,
};

function sanitizeUsername(input: string): string {
  return input.trim().replace(/^@/, '').replace(/^https?:\/\/(www\.)?github\.com\//i, '').split('/')[0] ?? '';
}

function authHeaders(token?: string): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
  };
  if (token && token.trim().length > 0) {
    headers.Authorization = `Bearer ${token.trim()}`;
  }
  return headers;
}

function handleHttpError(status: number, rateRemaining: string | null, rateReset: string | null): GitHubApiError {
  if (status === 404) {
    return new GitHubApiError('Akun GitHub tidak ditemukan.', 404, 'not_found');
  }
  if (status === 401) {
    return new GitHubApiError('GitHub token tidak valid atau sudah kedaluwarsa.', 401, 'unauthorized');
  }
  if (status === 403 || status === 429) {
    if (rateRemaining === '0' || status === 429) {
      const resetMinutes = rateReset
        ? Math.max(1, Math.ceil((Number(rateReset) * 1000 - Date.now()) / 60_000))
        : null;
      const hint = resetMinutes ? ` Coba lagi sekitar ${resetMinutes} menit lagi atau masukkan GitHub token.` : '';
      return new GitHubApiError(`Batas permintaan GitHub API tercapai.${hint}`, status, 'rate_limit');
    }
    return new GitHubApiError('Akses ke GitHub API ditolak sementara.', status, 'rate_limit');
  }
  return new GitHubApiError(`Gagal mengambil data GitHub (HTTP ${status}).`, status, 'unknown');
}

async function fetchJson<T>(url: string, headers: Record<string, string>): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, { headers });
  } catch {
    throw new GitHubApiError('Tidak bisa terhubung ke api.github.com. Cek koneksi internetmu.', 0, 'network');
  }
  if (!res.ok) {
    throw handleHttpError(
      res.status,
      res.headers.get('x-ratelimit-remaining'),
      res.headers.get('x-ratelimit-reset')
    );
  }
  return (await res.json()) as T;
}

function mapRestUser(raw: RawRestUser): GitHubUserProfile {
  return {
    login: raw.login,
    name: raw.name,
    avatarUrl: raw.avatar_url,
    bio: raw.bio,
    company: raw.company,
    location: raw.location,
    blog: raw.blog,
    followers: raw.followers,
    following: raw.following,
    publicRepos: raw.public_repos,
    createdAt: raw.created_at,
    htmlUrl: raw.html_url,
  };
}

function mapRestRepo(raw: RawRestRepo): GitHubRepoSummary {
  return {
    name: raw.name,
    fullName: raw.full_name,
    htmlUrl: raw.html_url,
    description: raw.description,
    language: raw.language,
    topics: raw.topics ?? [],
    stars: raw.stargazers_count,
    forks: raw.forks_count,
    openIssues: raw.open_issues_count,
    sizeKb: raw.size,
    isFork: raw.fork,
    isPrivate: raw.private,
    createdAt: raw.created_at,
    pushedAt: raw.pushed_at,
    updatedAt: raw.updated_at,
    defaultBranch: raw.default_branch,
  };
}

function buildReportFromParts(params: {
  username: string;
  year: number;
  dataSource: 'graphql' | 'rest';
  includesPrivate: boolean;
  profile: GitHubUserProfile;
  repos: GitHubRepoSummary[];
  calendar: ContributionDay[];
  totalContributions: number | null;
  commits: number | null;
  prsCreated: number;
  issuesCreated: number;
  reviewsGiven: number | null;
  restrictedContributions: number;
  reposContributedTo: number | null;
  notices: string[];
}): UnstashReport {
  const { year, repos, calendar } = params;
  const yearStart = `${year}-01-01`;
  const yearEnd = `${year}-12-31`;

  const reposCreatedInYear = repos.filter((r) => r.createdAt.slice(0, 10) >= yearStart && r.createdAt.slice(0, 10) <= yearEnd);
  const reposActiveInYear = repos.filter(
    (r) =>
      (r.pushedAt && r.pushedAt.slice(0, 10) >= yearStart && r.pushedAt.slice(0, 10) <= yearEnd) ||
      (r.commitsInYear && r.commitsInYear > 0)
  );

  // Use active repos in that year if available; fallback to all owned repos for older/empty profiles.
  const analysisPool = reposActiveInYear.length > 0 ? reposActiveInYear : repos;

  const originalReposCount = repos.filter((r) => !r.isFork).length;
  const forkedReposCount = repos.filter((r) => r.isFork).length;
  const starsEarnedTotal = repos.reduce((sum, r) => sum + r.stars, 0);
  const starsOnNewRepos = reposCreatedInYear.reduce((sum, r) => sum + r.stars, 0);
  const forksTotal = repos.reduce((sum, r) => sum + r.forks, 0);

  const topRepos = [...analysisPool]
    .sort((a, b) => {
      const commitDelta = (b.commitsInYear ?? 0) - (a.commitsInYear ?? 0);
      if (commitDelta !== 0) return commitDelta;
      if (b.stars !== a.stars) return b.stars - a.stars;
      return b.pushedAt.localeCompare(a.pushedAt);
    })
    .slice(0, 6);

  const streaks = calendar.length > 0 ? computeStreaks(calendar, year) : null;
  const languages = computeLanguageStats(analysisPool);
  const categories = computeCategories(reposCreatedInYear.length >= 3 ? reposCreatedInYear : analysisPool);

  const persona = determinePersona({
    streaks,
    languages,
    reposCreatedCount: reposCreatedInYear.length,
    prsCreated: params.prsCreated,
    starsEarnedTotal,
    totalContributions: params.totalContributions,
    weekdayTotals: streaks ? streaks.weekdayTotals : null,
  });

  const createdYear = new Date(params.profile.createdAt).getUTCFullYear();
  const accountAgeYears = Math.max(1, year - createdYear + 1);

  return {
    username: params.profile.login,
    year,
    generatedAt: new Date().toISOString(),
    dataSource: params.dataSource,
    includesPrivate: params.includesPrivate,
    profile: params.profile,
    totalContributions: params.totalContributions,
    calendar,
    streaks,
    reposCreatedInYear,
    reposActiveInYear,
    topRepos,
    totalOwnedRepos: repos.length,
    originalReposCount,
    forkedReposCount,
    languages,
    categories,
    collaboration: {
      commits: params.commits,
      prsCreated: params.prsCreated,
      issuesCreated: params.issuesCreated,
      reviewsGiven: params.reviewsGiven,
      starsEarnedTotal,
      starsOnNewRepos,
      forksTotal,
      restrictedContributions: params.restrictedContributions,
      reposContributedTo: params.reposContributedTo,
    },
    persona,
    notices: params.notices,
    accountAgeYears,
  };
}

interface GraphQLPayload {
  data?: {
    user: {
      login: string;
      name: string | null;
      avatarUrl: string;
      bio: string | null;
      company: string | null;
      location: string | null;
      websiteUrl: string | null;
      createdAt: string;
      url: string;
      followers: { totalCount: number };
      following: { totalCount: number };
      repositories: {
        totalCount: number;
        nodes: Array<{
          name: string;
          nameWithOwner: string;
          url: string;
          description: string | null;
          primaryLanguage: { name: string } | null;
          repositoryTopics: { nodes: Array<{ topic: { name: string } }> };
          stargazerCount: number;
          forkCount: number;
          issues: { totalCount: number };
          diskUsage: number;
          isFork: boolean;
          isPrivate: boolean;
          createdAt: string;
          pushedAt: string;
          updatedAt: string;
          defaultBranchRef: { name: string } | null;
        }>;
      };
      contributionsCollection: {
        totalCommitContributions: number;
        totalPullRequestContributions: number;
        totalIssueContributions: number;
        totalPullRequestReviewContributions: number;
        restrictedContributionsCount: number;
        totalRepositoriesWithContributedCommits: number;
        commitContributionsByRepository: Array<{
          repository: {
            name: string;
            nameWithOwner: string;
            url: string;
            description: string | null;
            primaryLanguage: { name: string } | null;
            stargazerCount: number;
            forkCount: number;
            isFork: boolean;
            isPrivate: boolean;
          };
          contributions: { totalCount: number };
        }>;
        contributionCalendar: {
          totalContributions: number;
          weeks: Array<{
            contributionDays: Array<{
              date: string;
              contributionCount: number;
              contributionLevel: string;
            }>;
          }>;
        };
      };
    } | null;
  };
  errors?: Array<{ message: string; type?: string }>;
}

const GRAPHQL_QUERY = `
query UnstashUserYear($login: String!, $from: DateTime!, $to: DateTime!) {
  user(login: $login) {
    login
    name
    avatarUrl(size: 256)
    bio
    company
    location
    websiteUrl
    createdAt
    url
    followers { totalCount }
    following { totalCount }
    repositories(first: 100, ownerAffiliations: OWNER, orderBy: { field: PUSHED_AT, direction: DESC }) {
      totalCount
      nodes {
        name
        nameWithOwner
        url
        description
        primaryLanguage { name }
        repositoryTopics(first: 10) {
          nodes { topic { name } }
        }
        stargazerCount
        forkCount
        issues(states: OPEN) { totalCount }
        diskUsage
        isFork
        isPrivate
        createdAt
        pushedAt
        updatedAt
        defaultBranchRef { name }
      }
    }
    contributionsCollection(from: $from, to: $to) {
      totalCommitContributions
      totalPullRequestContributions
      totalIssueContributions
      totalPullRequestReviewContributions
      restrictedContributionsCount
      totalRepositoriesWithContributedCommits
      commitContributionsByRepository(maxRepositories: 50) {
        repository {
          name
          nameWithOwner
          url
          description
          primaryLanguage { name }
          stargazerCount
          forkCount
          isFork
          isPrivate
        }
        contributions { totalCount }
      }
      contributionCalendar {
        totalContributions
        weeks {
          contributionDays {
            date
            contributionCount
            contributionLevel
          }
        }
      }
    }
  }
}
`;

export function mapGraphQLUserToReport(payload: GraphQLPayload, year: number, includesPrivate: boolean): UnstashReport {
  const user = payload.data?.user;
  if (!user) {
    throw new GitHubApiError('Akun GitHub tidak ditemukan.', 404, 'not_found');
  }

  const profile: GitHubUserProfile = {
    login: user.login,
    name: user.name,
    avatarUrl: user.avatarUrl,
    bio: user.bio,
    company: user.company,
    location: user.location,
    blog: user.websiteUrl,
    followers: user.followers.totalCount,
    following: user.following.totalCount,
    publicRepos: user.repositories.totalCount,
    createdAt: user.createdAt,
    htmlUrl: user.url,
  };

  const commitCountMap = new Map<string, number>();
  for (const item of user.contributionsCollection.commitContributionsByRepository) {
    commitCountMap.set(item.repository.nameWithOwner.toLowerCase(), item.contributions.totalCount);
  }

  const repoMap = new Map<string, GitHubRepoSummary>();
  for (const node of user.repositories.nodes) {
    const summary: GitHubRepoSummary = {
      name: node.name,
      fullName: node.nameWithOwner,
      htmlUrl: node.url,
      description: node.description,
      language: node.primaryLanguage?.name ?? null,
      topics: node.repositoryTopics.nodes.map((t) => t.topic.name),
      stars: node.stargazerCount,
      forks: node.forkCount,
      openIssues: node.issues.totalCount,
      sizeKb: node.diskUsage ?? 0,
      isFork: node.isFork,
      isPrivate: node.isPrivate,
      createdAt: node.createdAt,
      pushedAt: node.pushedAt,
      updatedAt: node.updatedAt,
      defaultBranch: node.defaultBranchRef?.name ?? 'main',
      commitsInYear: commitCountMap.get(node.nameWithOwner.toLowerCase()),
    };
    repoMap.set(summary.fullName.toLowerCase(), summary);
  }

  // Also add contributed repos that might belong to orgs or weren't in top 100 owned repos.
  for (const item of user.contributionsCollection.commitContributionsByRepository) {
    const key = item.repository.nameWithOwner.toLowerCase();
    if (!repoMap.has(key)) {
      repoMap.set(key, {
        name: item.repository.name,
        fullName: item.repository.nameWithOwner,
        htmlUrl: item.repository.url,
        description: item.repository.description,
        language: item.repository.primaryLanguage?.name ?? null,
        topics: [],
        stars: item.repository.stargazerCount,
        forks: item.repository.forkCount,
        openIssues: 0,
        sizeKb: 0,
        isFork: item.repository.isFork,
        isPrivate: item.repository.isPrivate,
        createdAt: `${year}-01-01T00:00:00Z`,
        pushedAt: `${year}-12-31T00:00:00Z`,
        updatedAt: `${year}-12-31T00:00:00Z`,
        defaultBranch: 'main',
        commitsInYear: item.contributions.totalCount,
      });
    }
  }

  const calendar: ContributionDay[] = [];
  for (const week of user.contributionsCollection.contributionCalendar.weeks) {
    for (const day of week.contributionDays) {
      if (day.date.startsWith(`${year}-`)) {
        calendar.push({
          date: day.date,
          count: day.contributionCount,
          level: CONTRIBUTION_LEVEL_MAP[day.contributionLevel] ?? 0,
        });
      }
    }
  }

  const notices: string[] = [];
  if (user.repositories.totalCount > 100) {
    notices.push(`Menampilkan 100 repositori paling aktif dari total ${user.repositories.totalCount} repositori.`);
  }

  const cc = user.contributionsCollection;
  return buildReportFromParts({
    username: user.login,
    year,
    dataSource: 'graphql',
    includesPrivate: includesPrivate || cc.restrictedContributionsCount > 0,
    profile,
    repos: Array.from(repoMap.values()),
    calendar,
    totalContributions: cc.contributionCalendar.totalContributions,
    commits: cc.totalCommitContributions,
    prsCreated: cc.totalPullRequestContributions,
    issuesCreated: cc.totalIssueContributions,
    reviewsGiven: cc.totalPullRequestReviewContributions,
    restrictedContributions: cc.restrictedContributionsCount,
    reposContributedTo: cc.totalRepositoriesWithContributedCommits,
    notices,
  });
}

async function fetchViaGraphQL(username: string, year: number, token: string): Promise<UnstashReport> {
  const from = `${year}-01-01T00:00:00Z`;
  const to = `${year}-12-31T23:59:59Z`;

  let res: Response;
  try {
    res = await fetch('https://api.github.com/graphql', {
      method: 'POST',
      headers: {
        ...authHeaders(token),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        query: GRAPHQL_QUERY,
        variables: { login: username, from, to },
      }),
    });
  } catch {
    throw new GitHubApiError('Tidak bisa terhubung ke GitHub GraphQL API.', 0, 'network');
  }

  if (!res.ok) {
    throw handleHttpError(
      res.status,
      res.headers.get('x-ratelimit-remaining'),
      res.headers.get('x-ratelimit-reset')
    );
  }

  const payload = (await res.json()) as GraphQLPayload;
  if (payload.errors && payload.errors.length > 0 && !payload.data?.user) {
    const first = payload.errors[0];
    if (first.type === 'NOT_FOUND') {
      throw new GitHubApiError('Akun GitHub tidak ditemukan.', 404, 'not_found');
    }
    throw new GitHubApiError(first.message, 400, 'unknown');
  }

  return mapGraphQLUserToReport(payload, year, true);
}

async function fetchSearchCount(query: string, headers: Record<string, string>): Promise<number> {
  try {
    const data = await fetchJson<{ total_count: number }>(
      `https://api.github.com/search/issues?q=${encodeURIComponent(query)}&per_page=1`,
      headers
    );
    return data.total_count ?? 0;
  } catch {
    return 0;
  }
}

async function fetchViaRest(username: string, year: number): Promise<UnstashReport> {
  const headers = authHeaders();
  const rawUser = await fetchJson<RawRestUser>(`https://api.github.com/users/${encodeURIComponent(username)}`, headers);
  const profile = mapRestUser(rawUser);

  const repos: GitHubRepoSummary[] = [];
  const maxPages = Math.min(3, Math.max(1, Math.ceil(profile.publicRepos / 100)));

  const pageResults = await Promise.all(
    Array.from({ length: maxPages }, (_, idx) =>
      fetchJson<RawRestRepo[]>(
        `https://api.github.com/users/${encodeURIComponent(username)}/repos?per_page=100&sort=pushed&type=owner&page=${idx + 1}`,
        headers
      ).catch(() => [] as RawRestRepo[])
    )
  );
  for (const list of pageResults) {
    for (const rawRepo of list) {
      repos.push(mapRestRepo(rawRepo));
    }
  }

  const [prsCreated, issuesCreated] = await Promise.all([
    fetchSearchCount(`author:${profile.login}+type:pr+created:${year}-01-01..${year}-12-31`, headers),
    fetchSearchCount(`author:${profile.login}+type:issue+created:${year}-01-01..${year}-12-31`, headers),
  ]);

  const notices: string[] = [
    'Mode publik REST aktif: streak harian dan heatmap commit membutuhkan GitHub token (GraphQL API).',
  ];
  if (profile.publicRepos > 300) {
    notices.push(`Menampilkan 300 repositori paling baru diperbarui dari total ${profile.publicRepos}.`);
  }

  return buildReportFromParts({
    username: profile.login,
    year,
    dataSource: 'rest',
    includesPrivate: false,
    profile,
    repos,
    calendar: [],
    totalContributions: null,
    commits: null,
    prsCreated,
    issuesCreated,
    reviewsGiven: null,
    restrictedContributions: 0,
    reposContributedTo: null,
    notices,
  });
}

export async function fetchUnstashReport(options: {
  username: string;
  year: number;
  token?: string;
}): Promise<UnstashReport> {
  const cleanUser = sanitizeUsername(options.username);
  if (!cleanUser) {
    throw new GitHubApiError('Masukkan username GitHub terlebih dahulu.', 400, 'unknown');
  }

  const token = options.token?.trim();
  if (token) {
    return fetchViaGraphQL(cleanUser, options.year, token);
  }

  // Try optional serverless backend endpoint (/api/unstash) first when deployed with a server GITHUB_TOKEN.
  try {
    const apiRes = await fetch(
      `/api/unstash?username=${encodeURIComponent(cleanUser)}&year=${encodeURIComponent(String(options.year))}`
    );
    if (apiRes.ok) {
      const contentType = apiRes.headers.get('content-type') ?? '';
      if (contentType.includes('application/json')) {
        const json = (await apiRes.json()) as GraphQLPayload;
        if (json?.data?.user) {
          return mapGraphQLUserToReport(json, options.year, false);
        }
      }
    }
  } catch {
    // Expected in local static dev or static hosting without Functions.
  }

  return fetchViaRest(cleanUser, options.year);
}
