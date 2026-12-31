#!/usr/bin/env node
/**
 * Unstash CLI: GitHub year-in-review directly in your terminal.
 * Usage:
 *   node cli/unstash.mjs <username> [--year 2026] [--json]
 *   GITHUB_TOKEN=ghp_... node cli/unstash.mjs <username>
 */

const args = process.argv.slice(2);
const helpFlag = args.includes('--help') || args.includes('-h');
const jsonFlag = args.includes('--json');

if (helpFlag || args.length === 0) {
  console.log(`Unstash CLI: git stash pop --year

Usage:
  unstash <github-username> [--year YYYY] [--json]

Env:
  GITHUB_TOKEN   Optional token for GraphQL streaks, heatmap, and private repos.
`);
  process.exit(helpFlag ? 0 : 1);
}

let username = '';
let year = new Date().getFullYear();

for (let i = 0; i < args.length; i += 1) {
  const arg = args[i];
  if (arg === '--year' || arg === '-y') {
    const val = Number(args[i + 1]);
    if (!Number.isInteger(val) || val < 2008 || val > 2100) {
      console.error('Invalid --year value. Expected YYYY between 2008 and 2100.');
      process.exit(1);
    }
    year = val;
    i += 1;
  } else if (!arg.startsWith('-') && !username) {
    username = arg.replace(/^@/, '').trim();
  }
}

if (!username) {
  console.error('Please provide a GitHub username.');
  process.exit(1);
}

const token = process.env.GITHUB_TOKEN?.trim() || '';
const headers = {
  Accept: 'application/vnd.github+json',
  'User-Agent': 'unstash-cli/0.1.0',
  ...(token ? { Authorization: `Bearer ${token}` } : {}),
};

const GRAPHQL_QUERY = `
query UnstashCli($login: String!, $from: DateTime!, $to: DateTime!) {
  user(login: $login) {
    login
    name
    publicRepos: repositories(ownerAffiliations: OWNER, privacy: PUBLIC) { totalCount }
    repositories(first: 100, ownerAffiliations: OWNER, orderBy: { field: PUSHED_AT, direction: DESC }) {
      nodes {
        name
        primaryLanguage { name }
        stargazerCount
        forkCount
        isFork
        createdAt
        pushedAt
      }
    }
    contributionsCollection(from: $from, to: $to) {
      totalCommitContributions
      totalPullRequestContributions
      totalIssueContributions
      totalPullRequestReviewContributions
      contributionCalendar {
        totalContributions
        weeks {
          contributionDays { date contributionCount }
        }
      }
    }
  }
}
`;

function daysBetweenUTC(a, b) {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
}

function calcStreaks(days) {
  const sorted = [...days].sort((a, b) => a.date.localeCompare(b.date));
  let activeDays = 0;
  let longest = 0;
  let run = 0;
  let prev = null;
  const monthly = new Array(12).fill(0);

  for (const d of sorted) {
    const m = Number(d.date.slice(5, 7)) - 1;
    if (m >= 0 && m < 12) monthly[m] += d.contributionCount;
    if (d.contributionCount > 0) {
      activeDays += 1;
      if (prev && daysBetweenUTC(prev, d.date) === 1) run += 1;
      else run = 1;
      if (run > longest) longest = run;
      prev = d.date;
    } else {
      run = 0;
      prev = null;
    }
  }

  let current = 0;
  let idx = sorted.length - 1;
  if (idx >= 0 && sorted[idx].contributionCount === 0 && idx > 0 && sorted[idx - 1].contributionCount > 0) {
    idx -= 1;
  }
  let last = null;
  while (idx >= 0 && sorted[idx].contributionCount > 0) {
    if (!last || daysBetweenUTC(sorted[idx].date, last) === 1) {
      current += 1;
      last = sorted[idx].date;
    } else {
      break;
    }
    idx -= 1;
  }

  return { longestStreak: longest, currentStreak: current, activeDays, totalDays: sorted.length, monthly };
}

function summarizeLanguages(repos) {
  const map = new Map();
  let total = 0;
  for (const r of repos) {
    const lang = r.language;
    if (!lang) continue;
    map.set(lang, (map.get(lang) || 0) + 1);
    total += 1;
  }
  return Array.from(map.entries())
    .map(([name, count]) => ({ name, count, percent: total ? Math.round((count / total) * 1000) / 10 : 0 }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);
}

const useColor = process.stdout.isTTY && !jsonFlag;
const bold = (s) => (useColor ? `\x1b[1m${s}\x1b[0m` : s);
const accent = (s) => (useColor ? `\x1b[38;5;166m${s}\x1b[0m` : s);
const dim = (s) => (useColor ? `\x1b[2m${s}\x1b[0m` : s);

async function run() {
  const yearStart = `${year}-01-01`;
  const yearEnd = `${year}-12-31`;

  let summary;

  if (token) {
    const res = await fetch('https://api.github.com/graphql', {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query: GRAPHQL_QUERY,
        variables: {
          login: username,
          from: `${year}-01-01T00:00:00Z`,
          to: `${year}-12-31T23:59:59Z`,
        },
      }),
    });
    if (!res.ok) {
      console.error(`GitHub GraphQL error: HTTP ${res.status}`);
      process.exit(1);
    }
    const payload = await res.json();
    const user = payload.data?.user;
    if (!user) {
      console.error(`GitHub user "${username}" not found.`);
      process.exit(1);
    }

    const repos = user.repositories.nodes.map((r) => ({
      name: r.name,
      language: r.primaryLanguage?.name || null,
      stars: r.stargazerCount,
      createdAt: r.createdAt,
      pushedAt: r.pushedAt,
    }));
    const createdInYear = repos.filter((r) => r.createdAt.slice(0, 10) >= yearStart && r.createdAt.slice(0, 10) <= yearEnd);
    const activeInYear = repos.filter((r) => r.pushedAt.slice(0, 10) >= yearStart && r.pushedAt.slice(0, 10) <= yearEnd);
    const days = user.contributionsCollection.contributionCalendar.weeks
      .flatMap((w) => w.contributionDays)
      .filter((d) => d.date.startsWith(`${year}-`));

    summary = {
      source: 'graphql',
      username: user.login,
      name: user.name || user.login,
      year,
      totalContributions: user.contributionsCollection.contributionCalendar.totalContributions,
      commits: user.contributionsCollection.totalCommitContributions,
      prs: user.contributionsCollection.totalPullRequestContributions,
      issues: user.contributionsCollection.totalIssueContributions,
      reviews: user.contributionsCollection.totalPullRequestReviewContributions,
      streaks: calcStreaks(days),
      reposCreatedInYear: createdInYear.length,
      reposActiveInYear: activeInYear.length,
      languages: summarizeLanguages(activeInYear.length ? activeInYear : repos),
      topRepos: [...(activeInYear.length ? activeInYear : repos)].sort((a, b) => b.stars - a.stars).slice(0, 5),
    };
  } else {
    const userRes = await fetch(`https://api.github.com/users/${encodeURIComponent(username)}`, { headers });
    if (!userRes.ok) {
      console.error(`GitHub user "${username}" error: HTTP ${userRes.status}`);
      process.exit(1);
    }
    const user = await userRes.json();
    const reposRes = await fetch(
      `https://api.github.com/users/${encodeURIComponent(username)}/repos?per_page=100&sort=pushed&type=owner`,
      { headers }
    );
    const rawRepos = reposRes.ok ? await reposRes.json() : [];
    const repos = rawRepos.map((r) => ({
      name: r.name,
      language: r.language || null,
      stars: r.stargazers_count,
      createdAt: r.created_at,
      pushedAt: r.pushed_at,
    }));
    const createdInYear = repos.filter((r) => r.createdAt.slice(0, 10) >= yearStart && r.createdAt.slice(0, 10) <= yearEnd);
    const activeInYear = repos.filter((r) => r.pushedAt.slice(0, 10) >= yearStart && r.pushedAt.slice(0, 10) <= yearEnd);

    summary = {
      source: 'rest',
      username: user.login,
      name: user.name || user.login,
      year,
      totalContributions: null,
      commits: null,
      prs: null,
      issues: null,
      reviews: null,
      streaks: null,
      reposCreatedInYear: createdInYear.length,
      reposActiveInYear: activeInYear.length,
      languages: summarizeLanguages(activeInYear.length ? activeInYear : repos),
      topRepos: [...(activeInYear.length ? activeInYear : repos)].sort((a, b) => b.stars - a.stars).slice(0, 5),
    };
  }

  if (jsonFlag) {
    console.log(JSON.stringify(summary, null, 2));
    return;
  }

  console.log('');
  console.log(`${accent('UNSTASH')} ${dim(`/ VOL. ${year}`)}  ${bold(summary.name)} ${dim(`(@${summary.username})`)}`);
  console.log(dim('─'.repeat(54)));

  if (summary.streaks) {
    console.log(`${bold('Contributions:')} ${accent(String(summary.totalContributions))}  ${dim(`(${summary.commits} commits, ${summary.prs} PRs, ${summary.issues} issues, ${summary.reviews} reviews)`)}`);
    console.log(`${bold('Longest streak:')} ${summary.streaks.longestStreak} days   ${bold('Recent streak:')} ${summary.streaks.currentStreak} days   ${bold('Active days:')} ${summary.streaks.activeDays}/${summary.streaks.totalDays}`);

    const maxM = Math.max(...summary.streaks.monthly, 1);
    const blocks = ' ▁▂▃▄▅▆▇█';
    const spark = summary.streaks.monthly
      .map((val) => blocks[Math.min(blocks.length - 1, Math.round((val / maxM) * (blocks.length - 1)))])
      .join('');
    console.log(`${bold('Monthly pace:')}  ${accent(spark)} ${dim('(Jan..Dec)')}`);
  } else {
    console.log(dim('Note: set GITHUB_TOKEN to include full GraphQL streaks and heatmap.'));
  }

  console.log(`${bold('Repositories:')}  ${summary.reposCreatedInYear} new in ${year} · ${summary.reposActiveInYear} active`);

  if (summary.languages.length > 0) {
    console.log('');
    console.log(bold('Top Languages'));
    for (const lang of summary.languages) {
      const barLen = Math.max(1, Math.round((lang.percent / 100) * 24));
      console.log(`  ${lang.name.padEnd(14)} ${accent('█'.repeat(barLen))}${dim('░'.repeat(24 - barLen))} ${String(lang.percent).padStart(5)}% (${lang.count})`);
    }
  }

  if (summary.topRepos.length > 0) {
    console.log('');
    console.log(bold('Standout Repos'));
    for (const r of summary.topRepos) {
      const langStr = r.language ? dim(` [${r.language}]`) : '';
      console.log(`  ${r.name}${langStr} ${dim(`(${r.stars} stars)`)}`);
    }
  }

  console.log('');
}

run().catch((err) => {
  console.error(err?.message || String(err));
  process.exit(1);
});
