#!/usr/bin/env node
/**
 * Unstash Video Generator
 * Generates a 28s 9:16 (1080x1920) dark-mode GitHub Wrapped IG Story video
 * with a deterministic WebGL GLSL sky shader and GitHub Octocat mark.
 *
 * Usage:
 *   node scripts/render-video.mjs <username> [--year 2026] [--out path.mp4] [--quality looks] [--skip-render]
 *   GITHUB_TOKEN=ghp_xxx node scripts/render-video.mjs <username>
 */

import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {
  computeCategories,
  computeLanguageStats,
  computeStreaks,
  determinePersona,
} from '../src/lib/analytics.ts';

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTH_FULL = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const LEVEL_MAP = { NONE: 0, FIRST_QUARTILE: 1, SECOND_QUARTILE: 2, THIRD_QUARTILE: 3, FOURTH_QUARTILE: 4 };
const HEAT_COLORS = ['rgba(244,237,224,0.08)', '#1E4432', '#2D6A46', '#58A86C', '#9BE0A2'];

const GH_PATH =
  'M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12';

function ghSvg(size = 28, color = '#F4EDE0') {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="${color}" aria-hidden="true" style="display:inline-block;vertical-align:middle;flex-shrink:0;"><path d="${GH_PATH}"/></svg>`;
}

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function fmt(n) {
  return Number(n).toLocaleString('en-US');
}

function fmtShortDate(iso) {
  if (!iso) return '';
  const dt = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(dt.getTime())) return iso;
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(dt);
}

function fmtMonthDay(iso) {
  if (!iso) return '';
  const dt = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(dt.getTime())) return iso;
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(dt);
}

function printHelp() {
  console.log(`Unstash Video Generator: 28s 9:16 GitHub Wrapped MP4 (HyperFrames)

Usage:
  npm run video -- <github-username> [options]

Options:
  --year YYYY       Year to summarize (default: current year)
  --out PATH        Output MP4 path (default: out/unstash-<user>-<year>.mp4)
  --quality LEVEL   draft | looks | delivery (default: looks)
  --skip-render     Generate the HyperFrames project only (do not render MP4)
  --help, -h        Show this help message

Auth (optional, unlocks GraphQL streak + 365-day contribution graph):
  GITHUB_TOKEN      Personal Access Token (read:user)
  Or sign in with GitHub CLI (gh auth login); used automatically if present.
`);
}

function parseArgs(argv) {
  const opts = {
    username: '',
    year: new Date().getFullYear(),
    out: '',
    quality: 'looks',
    skipRender: false,
    help: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--help' || a === '-h') opts.help = true;
    else if (a === '--skip-render') opts.skipRender = true;
    else if (a === '--year' || a === '-y') {
      const y = Number(argv[i + 1]);
      if (!Number.isInteger(y) || y < 2008 || y > 2100) {
        throw new Error('Invalid --year. Expected YYYY between 2008 and 2100.');
      }
      opts.year = y;
      i += 1;
    } else if (a === '--out' || a === '-o') {
      opts.out = argv[i + 1] ?? '';
      i += 1;
    } else if (a === '--quality') {
      const q = argv[i + 1] ?? '';
      if (!['draft', 'looks', 'delivery'].includes(q)) {
        throw new Error('Invalid --quality. Use draft, looks, or delivery.');
      }
      opts.quality = q;
      i += 1;
    } else if (!a.startsWith('-') && !opts.username) {
      opts.username = a.trim().replace(/^@/, '');
    }
  }
  return opts;
}

const GRAPHQL_QUERY = `
query UnstashVideo($login: String!, $from: DateTime!, $to: DateTime!) {
  user(login: $login) {
    login
    name
    avatarUrl(size: 256)
    followers { totalCount }
    repositories(first: 100, ownerAffiliations: OWNER, orderBy: { field: PUSHED_AT, direction: DESC }) {
      totalCount
      nodes {
        name
        nameWithOwner
        url
        description
        primaryLanguage { name }
        repositoryTopics(first: 8) { nodes { topic { name } } }
        stargazerCount
        forkCount
        isFork
        isPrivate
        createdAt
        pushedAt
      }
    }
    contributionsCollection(from: $from, to: $to) {
      totalCommitContributions
      totalPullRequestContributions
      totalIssueContributions
      totalPullRequestReviewContributions
      restrictedContributionsCount
      totalRepositoriesWithContributedCommits
      commitContributionsByRepository(maxRepositories: 25) {
        repository {
          name
          nameWithOwner
          primaryLanguage { name }
          stargazerCount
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

function tryGhGraphQL(username, year) {
  try {
    const raw = execFileSync(
      'gh',
      [
        'api',
        'graphql',
        '-f',
        `query=${GRAPHQL_QUERY}`,
        '-f',
        `login=${username}`,
        '-f',
        `from=${year}-01-01T00:00:00Z`,
        '-f',
        `to=${year}-12-31T23:59:59Z`,
      ],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }
    );
    const parsed = JSON.parse(raw);
    return parsed?.data?.user ? parsed : null;
  } catch {
    return null;
  }
}

async function fetchSummary(username, year) {
  const token = process.env.GITHUB_TOKEN?.trim() || '';
  const from = `${year}-01-01T00:00:00Z`;
  const to = `${year}-12-31T23:59:59Z`;

  let gqlPayload = null;
  if (token) {
    const res = await fetch('https://api.github.com/graphql', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        Accept: 'application/vnd.github+json',
        'User-Agent': 'unstash-video',
      },
      body: JSON.stringify({ query: GRAPHQL_QUERY, variables: { login: username, from, to } }),
    });
    if (!res.ok) {
      throw new Error(`GitHub GraphQL error: HTTP ${res.status}`);
    }
    gqlPayload = await res.json();
    if (!gqlPayload?.data?.user) {
      throw new Error(`GitHub user "${username}" not found.`);
    }
  } else {
    gqlPayload = tryGhGraphQL(username, year);
  }

  if (gqlPayload?.data?.user) {
    const u = gqlPayload.data.user;
    const cc = u.contributionsCollection;
    const calendar = cc.contributionCalendar.weeks
      .flatMap((w) => w.contributionDays)
      .filter((d) => d.date.startsWith(`${year}-`))
      .map((d) => ({ date: d.date, count: d.contributionCount, level: LEVEL_MAP[d.contributionLevel] ?? 0 }));

    const streaks = computeStreaks(calendar, year);
    const commitMap = new Map();
    for (const item of cc.commitContributionsByRepository) {
      commitMap.set(item.repository.nameWithOwner.toLowerCase(), item.contributions.totalCount);
    }
    const repos = u.repositories.nodes.map((n) => ({
      name: n.name,
      fullName: n.nameWithOwner,
      htmlUrl: n.url,
      description: n.description,
      language: n.primaryLanguage?.name ?? null,
      topics: n.repositoryTopics.nodes.map((t) => t.topic.name),
      stars: n.stargazerCount,
      forks: n.forkCount,
      openIssues: 0,
      sizeKb: 0,
      isFork: n.isFork,
      isPrivate: n.isPrivate,
      createdAt: n.createdAt,
      pushedAt: n.pushedAt,
      updatedAt: n.pushedAt,
      defaultBranch: 'main',
      commitsInYear: commitMap.get(n.nameWithOwner.toLowerCase()) ?? 0,
    }));

    const active = repos.filter((r) => r.pushedAt.startsWith(`${year}-`) || r.commitsInYear > 0);
    const created = repos.filter((r) => r.createdAt.startsWith(`${year}-`));
    const pool = active.length > 0 ? active : repos;
    const languages = computeLanguageStats(pool);
    const categories = computeCategories(created.length >= 3 ? created : pool);
    const starsTotal = repos.reduce((sum, r) => sum + r.stars, 0);
    const persona = determinePersona({
      streaks,
      languages,
      reposCreatedCount: created.length,
      prsCreated: cc.totalPullRequestContributions,
      starsEarnedTotal: starsTotal,
      totalContributions: cc.contributionCalendar.totalContributions,
      weekdayTotals: streaks.weekdayTotals,
    });

    return {
      source: 'graphql',
      username: u.login,
      name: u.name || u.login,
      avatarUrl: u.avatarUrl,
      year,
      followers: u.followers.totalCount,
      totalRepos: u.repositories.totalCount,
      totalContributions: cc.contributionCalendar.totalContributions,
      commits: cc.totalCommitContributions,
      restricted: cc.restrictedContributionsCount,
      prs: cc.totalPullRequestContributions,
      issues: cc.totalIssueContributions,
      reposContributed: cc.totalRepositoriesWithContributedCommits,
      reposCreatedInYear: created.length,
      reposActiveInYear: active.length,
      starsTotal,
      calendar,
      streaks,
      languages,
      categories,
      topRepos: cc.commitContributionsByRepository
        .filter((x) => !x.repository.isPrivate)
        .slice(0, 5)
        .map((x) => ({
          name: x.repository.name,
          value: x.contributions.totalCount,
          unit: 'commits',
          language: x.repository.primaryLanguage?.name ?? null,
        })),
      persona,
    };
  }

  // Zero-auth public REST API fallback
  const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'unstash-video' };
  const userRes = await fetch(`https://api.github.com/users/${encodeURIComponent(username)}`, { headers });
  if (!userRes.ok) {
    throw new Error(`GitHub user "${username}" error: HTTP ${userRes.status}`);
  }
  const u = await userRes.json();
  const reposRes = await fetch(
    `https://api.github.com/users/${encodeURIComponent(username)}/repos?per_page=100&sort=pushed&type=owner`,
    { headers }
  );
  const rawRepos = reposRes.ok ? await reposRes.json() : [];
  const repos = rawRepos.map((r) => ({
    name: r.name,
    fullName: r.full_name,
    htmlUrl: r.html_url,
    description: r.description,
    language: r.language ?? null,
    topics: r.topics ?? [],
    stars: r.stargazers_count,
    forks: r.forks_count,
    openIssues: r.open_issues_count,
    sizeKb: r.size,
    isFork: r.fork,
    isPrivate: r.private,
    createdAt: r.created_at,
    pushedAt: r.pushed_at,
    updatedAt: r.updated_at,
    defaultBranch: r.default_branch,
  }));

  let prs = 0;
  let issues = 0;
  try {
    const prRes = await fetch(
      `https://api.github.com/search/issues?q=${encodeURIComponent(`author:${u.login}+type:pr+created:${year}-01-01..${year}-12-31`)}&per_page=1`,
      { headers }
    );
    if (prRes.ok) prs = (await prRes.json()).total_count ?? 0;
    const isRes = await fetch(
      `https://api.github.com/search/issues?q=${encodeURIComponent(`author:${u.login}+type:issue+created:${year}-01-01..${year}-12-31`)}&per_page=1`,
      { headers }
    );
    if (isRes.ok) issues = (await isRes.json()).total_count ?? 0;
  } catch {
    // Search API rate limit fallback
  }

  const active = repos.filter((r) => r.pushedAt.startsWith(`${year}-`));
  const created = repos.filter((r) => r.createdAt.startsWith(`${year}-`));
  const pool = active.length > 0 ? active : repos;
  const languages = computeLanguageStats(pool);
  const categories = computeCategories(created.length >= 3 ? created : pool);
  const starsTotal = repos.reduce((sum, r) => sum + r.stars, 0);
  const persona = determinePersona({
    streaks: null,
    languages,
    reposCreatedCount: created.length,
    prsCreated: prs,
    starsEarnedTotal: starsTotal,
    totalContributions: null,
    weekdayTotals: null,
  });

  return {
    source: 'rest',
    username: u.login,
    name: u.name || u.login,
    avatarUrl: u.avatar_url,
    year,
    followers: u.followers,
    totalRepos: u.public_repos,
    totalContributions: null,
    commits: null,
    restricted: 0,
    prs,
    issues,
    reposContributed: active.length,
    reposCreatedInYear: created.length,
    reposActiveInYear: active.length,
    starsTotal,
    calendar: [],
    streaks: null,
    languages,
    categories,
    topRepos: [...pool]
      .sort((a, b) => b.stars - a.stars)
      .slice(0, 5)
      .map((r) => ({
        name: r.name,
        value: r.stars,
        unit: 'stars',
        language: r.language,
      })),
    persona,
  };
}

async function saveAvatar(url, targetPath, username) {
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error('avatar fetch failed');
    const buf = Buffer.from(await res.arrayBuffer());
    fs.writeFileSync(targetPath, buf);
    return 'assets/avatar.jpg';
  } catch {
    const svgPath = targetPath.replace(/\.jpg$/, '.svg');
    const initials = escapeHtml(username.slice(0, 2).toUpperCase());
    fs.writeFileSync(
      svgPath,
      `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"><rect width="256" height="256" fill="#1E2430"/><text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" fill="#F4EDE0" font-family="serif" font-size="96">${initials}</text></svg>`
    );
    return 'assets/avatar.svg';
  }
}

function getPersonaTitle(persona) {
  if (persona.id === 'streak-machine') return ['Keeper of', 'the Streak'];
  if (persona.id === 'weekend-builder') return ['Architect of', 'Weekends'];
  if (persona.id === 'shipper') return ['Maker of', 'Many Repos'];
  if (persona.id === 'collaborator') return ['Engine of', 'Pull Requests'];
  if (persona.id === 'polyglot') return ['Voice of', 'Many Tongues'];
  if (persona.id === 'craftsman') return ['Builder of', 'Quiet Signal'];
  return ['Keeper of', 'the Branch'];
}

function getPersonaTagline(persona) {
  if (persona.id === 'streak-machine') {
    return 'You keep to the quiet,<br/>yet never let the branch go cold.';
  }
  return escapeHtml(persona.taglineEn);
}

function buildCompositionProject(s, buildDir, avatarSrc) {
  fs.mkdirSync(path.join(buildDir, 'compositions'), { recursive: true });
  fs.mkdirSync(path.join(buildDir, 'assets'), { recursive: true });

  const safeUser = escapeHtml(s.username);
  const safeName = escapeHtml(s.name);
  const hasGql = s.source === 'graphql' && s.streaks && s.calendar.length > 0;

  const sharedCss = (extra) => `
    #root { position: absolute; inset: 0; background: transparent; color: #F4EDE0; font-family: "Inter", sans-serif; padding: 160px 64px 190px; display: flex; flex-direction: column; }
    .frame { flex: 1; background: rgba(8, 10, 16, 0.44); border: 1.5px solid rgba(244, 237, 224, 0.28); padding: 68px 58px; display: flex; flex-direction: column; justify-content: space-between; }
    .mast { display: flex; justify-content: space-between; border-bottom: 1px solid rgba(244, 237, 224, 0.22); padding-bottom: 24px; font-family: "IBM Plex Mono", monospace; font-size: 28px; font-weight: 500; letter-spacing: 0.04em; }
    .acc { color: #F0875E; font-weight: 600; display: inline-flex; align-items: center; gap: 14px; }
    .mut { color: #C6BEB0; }
    ${extra}
  `;

  // Heatmap SVG
  let heatSvg = '';
  let monthlyBarsHtml = '';
  let peakMonthIdx = 0;
  let peakMonthCount = 0;

  if (hasGql) {
    const firstDt = new Date(`${s.calendar[0].date}T00:00:00Z`);
    const lead = firstDt.getUTCDay();
    const cell = 13;
    const gap = 3;
    let rects = '';
    s.calendar.forEach((d, idx) => {
      const pos = idx + lead;
      const col = Math.floor(pos / 7);
      const row = pos % 7;
      rects += `<rect x="${col * (cell + gap)}" y="${row * (cell + gap)}" width="${cell}" height="${cell}" rx="2" fill="${HEAT_COLORS[d.level]}" />`;
    });
    const totalCols = Math.ceil((s.calendar.length + lead) / 7);
    const heatW = totalCols * (cell + gap) - gap;
    const heatH = 7 * (cell + gap) - gap;
    heatSvg = `<svg viewBox="0 0 ${heatW} ${heatH}" xmlns="http://www.w3.org/2000/svg">${rects}</svg>`;

    peakMonthIdx = s.streaks.busiestMonth?.month ?? 0;
    peakMonthCount = s.streaks.busiestMonth?.count ?? 0;
    const maxM = Math.max(...s.streaks.monthlyTotals, 1);
    monthlyBarsHtml = s.streaks.monthlyTotals
      .map((val, i) => {
        const pct = Math.max(5, Math.round((val / maxM) * 100));
        const fill = i === peakMonthIdx ? '#F0875E' : '#58A86C';
        return `<div class="hm-m-col">
          <div class="hm-m-val">${i === peakMonthIdx ? fmt(val) : ''}</div>
          <div class="hm-m-track"><div id="st-hm-b-${i}" class="hm-m-fill" style="height:${pct}%;background:${fill};"></div></div>
          <div class="hm-m-lbl">${MONTH_NAMES[i]}</div>
        </div>`;
      })
      .join('');
  }

  // Languages
  const langs = s.languages.slice(0, 5);
  const totalLangPct = langs.reduce((a, l) => a + l.percent, 0) || 1;
  const maxLangPct = Math.max(...langs.map((l) => l.percent), 1);
  const langStack = langs
    .map((l) => `<div style="width:${(l.percent / totalLangPct) * 100}%;background:${l.color};height:100%;"></div>`)
    .join('');
  const langRows = langs
    .map(
      (l, i) => `<div id="slg-r-${i}" class="lang-row">
      <div class="lang-left"><span class="lang-idx">0${i + 1}</span><span class="lang-dot" style="background:${l.color};"></span><span class="lang-name">${escapeHtml(l.name)}</span></div>
      <div class="lang-track"><div id="slg-f-${i}" class="lang-fill" style="width:${(l.percent / maxLangPct) * 100}%;background:${l.color};"></div></div>
      <div class="lang-pct">${l.percent.toFixed(1)}%</div>
    </div>`
    )
    .join('');

  // Top repos
  const topRepos = s.topRepos.slice(0, 5);
  const maxRepoVal = Math.max(...topRepos.map((r) => r.value), 1);
  const repoRows = topRepos
    .map(
      (r, i) => `<div id="spj-r-${i}" class="repo-row">
      <div class="repo-top"><span class="repo-name">${escapeHtml(r.name)}</span><span class="repo-meta">${r.language ? `${escapeHtml(r.language)} · ` : ''}${fmt(r.value)} ${r.unit}</span></div>
      <div class="repo-track"><div id="spj-f-${i}" class="repo-fill" style="width:${Math.max(12, Math.round((r.value / maxRepoVal) * 100))}%;"></div></div>
    </div>`
    )
    .join('');

  const topCats = s.categories
    .filter((c) => c.id !== 'experiments')
    .slice(0, 3)
    .map((c) => `<strong>${c.count}</strong> ${escapeHtml(c.labelEn)}`)
    .join(' · ');

  const peakWeekdayIdx = s.streaks
    ? s.streaks.weekdayTotals.indexOf(Math.max(...s.streaks.weekdayTotals))
    : 0;
  const peakWeekdayLabel = WEEKDAY_SHORT[peakWeekdayIdx] ?? 'Thu';
  const peakWeekdayCount = s.streaks ? s.streaks.weekdayTotals[peakWeekdayIdx] : 0;

  const [personaLineA, personaLineB] = getPersonaTitle(s.persona);
  const personaTagline = getPersonaTagline(s.persona);

  const varsJson = JSON.stringify([
    { id: 'username', type: 'string', label: 'Username', default: s.username },
    { id: 'year', type: 'string', label: 'Year', default: String(s.year) },
  ]);

  fs.writeFileSync(
    path.join(buildDir, 'index.html'),
    `<!doctype html>
<html lang="en" data-composition-variables='${escapeHtml(varsJson).replaceAll('&quot;', '"')}'>
  <head>
    <meta charset="UTF-8" />
    <title>Unstash ${s.year} GitHub Wrapped - @${safeUser}</title>
    <style>
      * { box-sizing: border-box; margin: 0; padding: 0; }
      html, body { width: 1080px; height: 1920px; overflow: hidden; background: #06080E; font-family: "Inter", sans-serif; }
      #root { position: relative; width: 1080px; height: 1920px; overflow: hidden; }
      #sky-canvas { position: absolute; inset: 0; width: 1080px; height: 1920px; display: block; z-index: 0; }
      .scene-host { position: absolute; inset: 0; width: 1080px; height: 1920px; background: transparent; }
    </style>
    <script src="https://cdn.jsdelivr.net/npm/gsap@3.12.7/dist/gsap.min.js"></script>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="28" data-width="1080" data-height="1920" data-fps="30">
      <canvas id="sky-canvas" width="1080" height="1920" data-layout-ignore></canvas>
      <div id="intro" class="clip scene-host" data-composition-id="intro" data-composition-src="compositions/intro.html" data-start="0" data-duration="4.0" data-track-index="1" data-track-kind="graphics" data-width="1080" data-height="1920" style="z-index:1;"></div>
      <div id="contributions" class="clip scene-host" data-composition-id="contributions" data-composition-src="compositions/contributions.html" data-start="4.0" data-duration="4.0" data-track-index="1" data-track-kind="graphics" data-width="1080" data-height="1920" style="z-index:2;"></div>
      <div id="streaks" class="clip scene-host" data-composition-id="streaks" data-composition-src="compositions/streaks.html" data-start="8.0" data-duration="4.0" data-track-index="1" data-track-kind="graphics" data-width="1080" data-height="1920" style="z-index:3;"></div>
      <div id="heatmap" class="clip scene-host" data-composition-id="heatmap" data-composition-src="compositions/heatmap.html" data-start="12.0" data-duration="4.0" data-track-index="1" data-track-kind="graphics" data-width="1080" data-height="1920" style="z-index:4;"></div>
      <div id="languages" class="clip scene-host" data-composition-id="languages" data-composition-src="compositions/languages.html" data-start="16.0" data-duration="4.0" data-track-index="1" data-track-kind="graphics" data-width="1080" data-height="1920" style="z-index:5;"></div>
      <div id="projects" class="clip scene-host" data-composition-id="projects" data-composition-src="compositions/projects.html" data-start="20.0" data-duration="4.0" data-track-index="1" data-track-kind="graphics" data-width="1080" data-height="1920" style="z-index:6;"></div>
      <div id="outro" class="clip scene-host" data-composition-id="outro" data-composition-src="compositions/outro.html" data-start="24.0" data-duration="4.0" data-track-index="1" data-track-kind="graphics" data-width="1080" data-height="1920" style="z-index:7;"></div>
    </div>
    <script>
      (function initSkyShader() {
        const canvas = document.getElementById("sky-canvas");
        const gl = canvas.getContext("webgl", { preserveDrawingBuffer: true, antialias: false });
        let drawFrame = function () {};
        if (gl) {
          const vertSrc = \`
            attribute vec2 a_pos;
            varying vec2 v_uv;
            void main() { v_uv = a_pos * 0.5 + 0.5; gl_Position = vec4(a_pos, 0.0, 1.0); }
          \`;
          const fragSrc = \`
            precision highp float;
            varying vec2 v_uv;
            uniform vec2 u_res;
            uniform float u_time;
            float hash21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
            float noise(vec2 p) {
              vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
              return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x), mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x), f.y);
            }
            float fbm(vec2 p) {
              float v = 0.0; float amp = 0.52; mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
              for (int i = 0; i < 5; i++) { v += amp * noise(p); p = rot * p * 2.03 + vec2(17.1, 31.7); amp *= 0.5; }
              return v;
            }
            float starLayer(vec2 uv, float scale, float density, float t, float speed) {
              vec2 gv = fract(uv * scale) - 0.5; vec2 id = floor(uv * scale); float n = hash21(id);
              if (n < density) return 0.0;
              vec2 offset = vec2(hash21(id + 3.1) - 0.5, hash21(id + 7.9) - 0.5) * 0.62;
              float d = length(gv - offset);
              float twinkle = 0.62 + 0.38 * sin(t * speed + n * 62.83);
              return (smoothstep(0.09, 0.0, d) + smoothstep(0.24, 0.0, d) * 0.28) * twinkle;
            }
            void main() {
              vec2 uv = v_uv; float aspect = u_res.x / u_res.y; vec2 p = vec2((uv.x - 0.5) * aspect, uv.y);
              vec3 zenith = vec3(0.024, 0.032, 0.062); vec3 midSky = vec3(0.055, 0.088, 0.148);
              vec3 dusk = vec3(0.145, 0.105, 0.115); vec3 ember = vec3(0.320, 0.165, 0.118);
              float drift = sin(u_time * 0.14) * 0.03;
              vec3 col = mix(midSky, zenith, smoothstep(0.22, 0.96, uv.y));
              col = mix(dusk, col, smoothstep(0.08, 0.42 + drift, uv.y));
              col += ember * exp(-pow((uv.y - 0.03) * 4.8, 2.0)) * (0.85 + 0.15 * sin(u_time * 0.22));
              float auroraNoise = fbm(vec2((uv.x * 2.2 + uv.y * 1.4 - u_time * 0.028) * 1.4, uv.y * 3.0 + u_time * 0.02));
              float auroraMask = smoothstep(0.35, 0.85, uv.y) * smoothstep(1.02, 0.52, uv.y);
              col += mix(vec3(0.18, 0.38, 0.44), vec3(0.62, 0.36, 0.26), smoothstep(0.2, 0.9, uv.x)) * pow(max(0.0, auroraNoise - 0.36), 1.65) * 1.85 * auroraMask * 0.46;
              vec2 moonPos = vec2(0.185, 0.765); float moonDist = length(p - moonPos);
              col += vec3(0.92, 0.86, 0.75) * exp(-moonDist * 4.8) * 0.24;
              col = mix(col, vec3(0.98, 0.94, 0.86), smoothstep(0.036, 0.032, moonDist) * smoothstep(0.027, 0.031, length(p - (moonPos + vec2(0.014, 0.010)))) * 0.9);
              vec2 cUv = vec2(p.x * 2.4 + u_time * 0.022, uv.y * 4.2);
              float warp = fbm(cUv + vec2(u_time * 0.01, 0.0));
              float clouds = fbm(cUv * 1.3 + warp * 0.95);
              float cloudMask = smoothstep(0.46, 0.84, clouds) * (0.28 + 0.72 * smoothstep(0.0, 0.55, 1.0 - uv.y));
              float rim = smoothstep(0.42, 0.78, clouds - fbm(cUv + vec2(0.06, 0.09)) * 0.55);
              vec3 cloudCol = mix(vec3(0.04, 0.055, 0.095), mix(vec3(0.32, 0.22, 0.20), vec3(0.42, 0.50, 0.62), smoothstep(0.18, 0.82, uv.y)), rim * 0.85 + 0.2);
              col = mix(col, cloudCol, cloudMask * 0.52);
              float starMask = smoothstep(0.16, 0.62, uv.y) * (1.0 - cloudMask * 0.75);
              col += vec3(0.96, 0.92, 0.84) * (starLayer(vec2(p.x, uv.y), 46.0, 0.945, u_time, 1.1) * 0.72 + starLayer(vec2(p.x + 1.7, uv.y + 0.9), 26.0, 0.972, u_time, 0.75) * 1.15) * starMask;
              float cometPhase = clamp((u_time - 5.0) / 13.0, 0.0, 1.0);
              vec2 cHead = vec2(-0.34 + cometPhase * 0.72, 0.89 - cometPhase * 0.24);
              vec2 cDir = normalize(vec2(0.72, -0.24)); vec2 rel = p - cHead; float proj = dot(rel, -cDir);
              float tail = smoothstep(0.24, 0.0, proj) * smoothstep(0.0, 0.008, proj) * exp(-length(rel + cDir * proj) * 260.0);
              col += vec3(0.99, 0.88, 0.72) * (tail * 0.65 + exp(-length(rel) * 140.0) * 0.95) * sin(cometPhase * 3.14159) * 0.8;
              col *= mix(0.62, 1.0, smoothstep(1.18, 0.32, length((uv - 0.5) * vec2(1.05, 0.95))));
              col += (hash21(uv * u_res + fract(u_time * 7.3)) - 0.5) * 0.018;
              gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
            }
          \`;
          const compile = (type, src) => { const sh = gl.createShader(type); gl.shaderSource(sh, src); gl.compileShader(sh); return sh; };
          const prog = gl.createProgram();
          gl.attachShader(prog, compile(gl.VERTEX_SHADER, vertSrc));
          gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, fragSrc));
          gl.linkProgram(prog); gl.useProgram(prog);
          const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
          gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, 1,1]), gl.STATIC_DRAW);
          const posLoc = gl.getAttribLocation(prog, "a_pos");
          gl.enableVertexAttribArray(posLoc); gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);
          const resLoc = gl.getUniformLocation(prog, "u_res");
          const timeLoc = gl.getUniformLocation(prog, "u_time");
          drawFrame = (t) => { gl.viewport(0, 0, 1080, 1920); gl.uniform2f(resLoc, 1080.0, 1920.0); gl.uniform1f(timeLoc, t); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
        }
        drawFrame(0);
        window.__timelines = window.__timelines || {};
        const mainTl = gsap.timeline({ paused: true });
        const clock = { t: 0 };
        mainTl.to(clock, { t: 28, duration: 28, ease: "none", onUpdate: () => drawFrame(clock.t) }, 0);
        window.__timelines["main"] = mainTl;
      })();
    </script>
  </body>
</html>
`
  );

  // Scene 1: Intro
  fs.writeFileSync(
    path.join(buildDir, 'compositions/intro.html'),
    `<template>
  <style>${sharedCss(`
    .center { padding: 48px 0; }
    .year { font-family: "Playfair Display", serif; font-size: 256px; line-height: 0.85; letter-spacing: -0.04em; color: #F0875E; font-weight: 700; }
    .head { margin-top: 48px; font-family: "Playfair Display", serif; font-size: 88px; line-height: 1.06; font-style: italic; color: #F4EDE0; }
    .sub { margin-top: 32px; font-family: "IBM Plex Mono", monospace; font-size: 28px; color: #C6BEB0; }
    .prof { display: flex; align-items: center; gap: 28px; border-top: 1.5px solid rgba(244, 237, 224, 0.28); padding-top: 40px; }
    .av { width: 120px; height: 120px; border-radius: 10px; border: 1.5px solid rgba(244, 237, 224, 0.65); object-fit: cover; }
    .nm { font-family: "Playfair Display", serif; font-size: 54px; font-weight: 700; line-height: 1.05; color: #F4EDE0; }
    .hd { margin-top: 8px; font-family: "IBM Plex Mono", monospace; font-size: 28px; color: #C6BEB0; display: inline-flex; align-items: center; gap: 12px; }
  `)}</style>
  <div id="root" data-composition-id="intro" data-width="1080" data-height="1920">
    <div id="si-card" class="frame">
      <div id="si-mast" class="mast"><span class="acc">${ghSvg(28)}<span>UNSTASH · GITHUB ${s.year}</span></span><span class="mut">I / VII</span></div>
      <div class="center">
        <div id="si-year" class="year">${s.year}</div>
        <div id="si-head" class="head">What endured<br/>in Git.</div>
        <div id="si-sub" class="sub">git stash pop --year=${s.year}</div>
      </div>
      <div id="si-prof" class="prof">
        <img class="av" src="${avatarSrc}" alt="${safeUser}" />
        <div>
          <div class="nm">${safeName}</div>
          <div class="hd">${ghSvg(26, '#C6BEB0')}<span>github.com/${safeUser}</span></div>
        </div>
      </div>
    </div>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    tl.fromTo("#si-card", { opacity: 0 }, { opacity: 1, duration: 0.4, ease: "power2.out" }, 0.0);
    tl.fromTo("#si-mast", { opacity: 0, y: -14 }, { opacity: 1, y: 0, duration: 0.45, ease: "power3.out" }, 0.12);
    tl.fromTo("#si-year", { opacity: 0, y: 44, scale: 0.94 }, { opacity: 1, y: 0, scale: 1, duration: 0.75, ease: "power4.out" }, 0.28);
    tl.fromTo("#si-head", { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.65, ease: "power3.out" }, 0.68);
    tl.fromTo("#si-sub", { opacity: 0 }, { opacity: 1, duration: 0.45 }, 1.15);
    tl.fromTo("#si-prof", { opacity: 0, y: 22 }, { opacity: 1, y: 0, duration: 0.6, ease: "power3.out" }, 1.25);
    tl.to("#si-card", { opacity: 0, y: -14, duration: 0.35, ease: "power2.in" }, 3.55);
    window.__timelines = window.__timelines || {};
    window.__timelines["intro"] = tl;
  </script>
</template>`
  );

  // Scene 2: Contributions
  const bigNum = hasGql ? s.totalContributions : s.starsTotal;
  const bigCopy = hasGql
    ? 'contributions etched into GitHub,<br/>both public and kept private.'
    : 'total stars across public<br/>GitHub repositories.';
  const s2Rows = hasGql
    ? `<div class="row"><span class="lbl">PUBLIC COMMITS</span><span class="val">${fmt(s.commits)}</span></div>
       <div class="row"><span class="lbl">PRIVATE REPOS</span><span class="val">${fmt(s.restricted)}</span></div>
       <div class="row"><span class="lbl">REPOS CONTRIBUTED</span><span class="val">${s.reposContributed}</span></div>`
    : `<div class="row"><span class="lbl">NEW REPOS</span><span class="val">${fmt(s.reposCreatedInYear)}</span></div>
       <div class="row"><span class="lbl">ACTIVE REPOS</span><span class="val">${fmt(s.reposActiveInYear)}</span></div>
       <div class="row"><span class="lbl">PULL REQUESTS</span><span class="val">${fmt(s.prs)}</span></div>`;

  fs.writeFileSync(
    path.join(buildDir, 'compositions/contributions.html'),
    `<template>
  <style>${sharedCss(`
    .kick { font-family: "IBM Plex Mono", monospace; font-size: 28px; color: #C6BEB0; letter-spacing: 0.05em; }
    .big { margin-top: 24px; font-family: "Playfair Display", serif; font-size: 224px; line-height: 0.88; font-weight: 700; color: #F0875E; }
    .sub { margin-top: 34px; font-family: "Playfair Display", serif; font-style: italic; font-size: 48px; line-height: 1.24; color: #F4EDE0; }
    .stats { display: flex; flex-direction: column; gap: 36px; border-top: 1.5px solid rgba(244, 237, 224, 0.28); padding-top: 42px; }
    .row { display: flex; justify-content: space-between; align-items: baseline; border-bottom: 1px solid rgba(244, 237, 224, 0.16); padding-bottom: 24px; }
    .row:last-child { border-bottom: none; padding-bottom: 0; }
    .lbl { font-family: "IBM Plex Mono", monospace; font-size: 28px; color: #C6BEB0; }
    .val { font-family: "Playfair Display", serif; font-size: 76px; font-weight: 700; line-height: 1; color: #F4EDE0; }
  `)}</style>
  <div id="root" data-composition-id="contributions" data-width="1080" data-height="1920">
    <div id="scb-card" class="frame">
      <div id="scb-mast" class="mast"><span class="acc">${ghSvg(28)}<span>${hasGql ? 'CONTRIBUTIONS' : 'REACH & IMPACT'}</span></span><span class="mut">II / VII</span></div>
      <div>
        <div id="scb-kick" class="kick">JAN 1 - DEC 31, ${s.year}</div>
        <div id="scb-num" class="big">0</div>
        <div id="scb-sub" class="sub">${bigCopy}</div>
      </div>
      <div id="scb-stats" class="stats">${s2Rows}</div>
    </div>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    const c = { v: 0 };
    const el = document.getElementById("scb-num");
    tl.fromTo("#scb-card", { opacity: 0 }, { opacity: 1, duration: 0.35 }, 0.0);
    tl.fromTo("#scb-mast", { opacity: 0, y: -12 }, { opacity: 1, y: 0, duration: 0.4 }, 0.08);
    tl.fromTo("#scb-kick", { opacity: 0 }, { opacity: 1, duration: 0.35 }, 0.18);
    tl.fromTo("#scb-num", { opacity: 0, scale: 0.92 }, { opacity: 1, scale: 1, duration: 0.55, ease: "power3.out" }, 0.2);
    tl.to(c, { v: ${bigNum}, duration: 1.5, ease: "power3.out", onUpdate: () => { el.textContent = Math.round(c.v).toLocaleString("en-US"); } }, 0.24);
    tl.fromTo("#scb-sub", { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 0.55 }, 0.72);
    tl.fromTo("#scb-stats", { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.65, ease: "power3.out" }, 1.1);
    tl.to("#scb-card", { opacity: 0, y: -14, duration: 0.35, ease: "power2.in" }, 3.55);
    window.__timelines = window.__timelines || {};
    window.__timelines["contributions"] = tl;
  </script>
</template>`
  );

  // Scene 3: Streaks
  const s3Body = hasGql
    ? `<div>
        <div id="sst-lbl" class="lbl-top">LONGEST STREAK</div>
        <div id="sst-num" class="num">0</div>
        <div id="sst-unit" class="unit">consecutive days<br/>on GitHub.</div>
        <div id="sst-range" class="range">${fmtShortDate(s.streaks.longestStart)} to ${fmtShortDate(s.streaks.longestEnd)}</div>
      </div>
      <div id="sst-ledger" class="ledger">
        <div class="cell"><div class="cl">ACTIVE DAYS</div><div class="cv">${s.streaks.activeDays}</div><div class="cs">${Math.round(s.streaks.activeRatio * 100)}% of year</div></div>
        <div class="cell"><div class="cl">CURRENT STREAK</div><div class="cv">${s.streaks.currentStreak} d</div><div class="cs">recent run</div></div>
        <div class="cell"><div class="cl">BUSIEST DAY</div><div class="cv">${s.streaks.busiestDay ? s.streaks.busiestDay.count : 0}</div><div class="cs">${s.streaks.busiestDay ? fmtMonthDay(s.streaks.busiestDay.date) : '-'}</div></div>
        <div class="cell"><div class="cl">PEAK WEEKDAY</div><div class="cv">${peakWeekdayLabel}</div><div class="cs">${fmt(peakWeekdayCount)} commits</div></div>
      </div>`
    : `<div>
        <div id="sst-lbl" class="lbl-top">PUBLIC ACTIVITY</div>
        <div id="sst-num" class="num">0</div>
        <div id="sst-unit" class="unit">active GitHub repos<br/>in ${s.year}.</div>
        <div id="sst-range" class="range">Pass GITHUB_TOKEN for daily streaks</div>
      </div>
      <div id="sst-ledger" class="ledger">
        <div class="cell"><div class="cl">NEW REPOS</div><div class="cv">${s.reposCreatedInYear}</div><div class="cs">created in ${s.year}</div></div>
        <div class="cell"><div class="cl">PULL REQUESTS</div><div class="cv">${s.prs}</div><div class="cs">opened</div></div>
        <div class="cell"><div class="cl">ISSUES</div><div class="cv">${s.issues}</div><div class="cs">opened</div></div>
        <div class="cell"><div class="cl">FOLLOWERS</div><div class="cv">${s.followers}</div><div class="cs">on GitHub</div></div>
      </div>`;

  const s3Target = hasGql ? s.streaks.longestStreak : s.reposActiveInYear;
  fs.writeFileSync(
    path.join(buildDir, 'compositions/streaks.html'),
    `<template>
  <style>${sharedCss(`
    .lbl-top { font-family: "IBM Plex Mono", monospace; font-size: 28px; color: #C6BEB0; }
    .num { margin-top: 16px; font-family: "Playfair Display", serif; font-size: 274px; line-height: 0.84; color: #F0875E; font-weight: 700; }
    .unit { margin-top: 42px; font-family: "Playfair Display", serif; font-size: 70px; font-style: italic; line-height: 1.06; color: #F4EDE0; }
    .range { margin-top: 22px; font-family: "IBM Plex Mono", monospace; font-size: 28px; color: #C6BEB0; }
    .ledger { display: grid; grid-template-columns: 1fr 1fr; border-top: 1.5px solid rgba(244, 237, 224, 0.28); border-bottom: 1.5px solid rgba(244, 237, 224, 0.28); }
    .cell { padding: 42px 18px 42px 0; border-bottom: 1px solid rgba(244, 237, 224, 0.16); }
    .cell:nth-child(even) { padding-left: 32px; padding-right: 0; border-left: 1px solid rgba(244, 237, 224, 0.16); }
    .cell:nth-child(3), .cell:nth-child(4) { border-bottom: none; }
    .cl { font-family: "IBM Plex Mono", monospace; font-size: 26px; color: #C6BEB0; }
    .cv { margin-top: 14px; font-family: "Playfair Display", serif; font-size: 68px; font-weight: 700; line-height: 1; color: #F4EDE0; }
    .cs { margin-top: 10px; font-family: "IBM Plex Mono", monospace; font-size: 26px; color: #C6BEB0; }
  `)}</style>
  <div id="root" data-composition-id="streaks" data-width="1080" data-height="1920">
    <div id="sst-card" class="frame">
      <div id="sst-mast" class="mast"><span class="acc">${ghSvg(28)}<span>COMMIT STREAK</span></span><span class="mut">III / VII</span></div>
      ${s3Body}
    </div>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    const c = { v: 0 };
    const el = document.getElementById("sst-num");
    tl.fromTo("#sst-card", { opacity: 0 }, { opacity: 1, duration: 0.35 }, 0.0);
    tl.fromTo("#sst-mast", { opacity: 0, y: -12 }, { opacity: 1, y: 0, duration: 0.38 }, 0.08);
    tl.fromTo("#sst-lbl", { opacity: 0 }, { opacity: 1, duration: 0.34 }, 0.16);
    tl.fromTo("#sst-num", { opacity: 0, y: 34, scale: 0.94 }, { opacity: 1, y: 0, scale: 1, duration: 0.58, ease: "power4.out" }, 0.2);
    tl.to(c, { v: ${s3Target}, duration: 1.45, ease: "power3.out", onUpdate: () => { el.textContent = String(Math.round(c.v)); } }, 0.24);
    tl.fromTo("#sst-unit", { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 0.52 }, 0.72);
    tl.fromTo("#sst-range", { opacity: 0 }, { opacity: 1, duration: 0.4 }, 1.0);
    tl.fromTo("#sst-ledger", { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.65, ease: "power3.out" }, 1.15);
    tl.to("#sst-card", { opacity: 0, y: -14, duration: 0.35, ease: "power2.in" }, 3.55);
    window.__timelines = window.__timelines || {};
    window.__timelines["streaks"] = tl;
  </script>
</template>`
  );

  // Scene 4: Heatmap
  const s4Inner = hasGql
    ? `<div>
        <div id="shm-title" class="title">${MONTH_FULL[peakMonthIdx]}<br/>burned brightest.</div>
        <div id="shm-sub" class="sub">${fmt(peakMonthCount)} contributions in a single month.</div>
      </div>
      <div id="shm-wrap" class="hm-wrap">${heatSvg}</div>
      <div class="hm-months">${monthlyBarsHtml}</div>`
    : `<div>
        <div id="shm-title" class="title">Built across<br/>the seasons.</div>
        <div id="shm-sub" class="sub">${s.reposCreatedInYear} new public repositories created in ${s.year}.</div>
      </div>
      <div id="shm-wrap" class="hm-wrap" style="padding:56px 40px;font-family:'IBM Plex Mono',monospace;font-size:28px;color:#C6BEB0;line-height:1.5;">
        Pass GITHUB_TOKEN (read:user) or run gh auth login to embed the full 365-day contribution graph.
      </div>
      <div style="height:200px;"></div>`;

  fs.writeFileSync(
    path.join(buildDir, 'compositions/heatmap.html'),
    `<template>
  <style>${sharedCss(`
    .title { font-family: "Playfair Display", serif; font-size: 82px; line-height: 1.04; font-weight: 700; font-style: italic; color: #F4EDE0; }
    .sub { margin-top: 20px; font-size: 32px; color: #C6BEB0; }
    .hm-wrap { background: rgba(6, 8, 13, 0.56); border: 1px solid rgba(244, 237, 224, 0.2); padding: 48px 18px; border-radius: 8px; }
    .hm-wrap svg { width: 100%; height: auto; display: block; }
    .hm-months { display: grid; grid-template-columns: repeat(12, 1fr); gap: 8px; height: 420px; align-items: end; border-top: 1px solid rgba(244, 237, 224, 0.22); padding-top: 36px; }
    .hm-m-col { display: flex; flex-direction: column; align-items: center; height: 100%; justify-content: flex-end; gap: 10px; }
    .hm-m-val { font-family: "IBM Plex Mono", monospace; font-size: 18px; font-weight: 600; color: #F0875E; min-height: 22px; }
    .hm-m-track { width: 100%; flex: 1; display: flex; align-items: flex-end; }
    .hm-m-fill { width: 100%; border-radius: 3px 3px 0 0; transform-origin: bottom center; }
    .hm-m-lbl { font-family: "IBM Plex Mono", monospace; font-size: 18px; color: #C6BEB0; }
  `)}</style>
  <div id="root" data-composition-id="heatmap" data-width="1080" data-height="1920">
    <div id="shm-card" class="frame">
      <div id="shm-mast" class="mast"><span class="acc">${ghSvg(28)}<span>CONTRIBUTION GRAPH</span></span><span class="mut">IV / VII</span></div>
      ${s4Inner}
    </div>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    tl.fromTo("#shm-card", { opacity: 0 }, { opacity: 1, duration: 0.35 }, 0.0);
    tl.fromTo("#shm-mast", { opacity: 0, y: -12 }, { opacity: 1, y: 0, duration: 0.38 }, 0.08);
    tl.fromTo("#shm-title", { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.55, ease: "power3.out" }, 0.18);
    tl.fromTo("#shm-sub", { opacity: 0 }, { opacity: 1, duration: 0.42 }, 0.42);
    tl.fromTo("#shm-wrap", { opacity: 0, clipPath: "inset(0 100% 0 0)" }, { opacity: 1, clipPath: "inset(0 0% 0 0)", duration: 1.4, ease: "power2.inOut" }, 0.5);
    for (let i = 0; i < 12; i++) {
      const b = document.getElementById("st-hm-b-" + i);
      if (b) tl.fromTo(b, { scaleY: 0 }, { scaleY: 1, duration: 0.52, ease: "power3.out" }, 1.15 + i * 0.08);
    }
    tl.to("#shm-card", { opacity: 0, y: -14, duration: 0.35, ease: "power2.in" }, 3.55);
    window.__timelines = window.__timelines || {};
    window.__timelines["heatmap"] = tl;
  </script>
</template>`
  );

  // Scene 5: Languages
  fs.writeFileSync(
    path.join(buildDir, 'compositions/languages.html'),
    `<template>
  <style>${sharedCss(`
    .title { font-family: "Playfair Display", serif; font-size: 86px; line-height: 1.03; font-weight: 700; font-style: italic; color: #F4EDE0; }
    .sub { margin-top: 20px; font-size: 32px; color: #C6BEB0; }
    .stack { height: 44px; display: flex; width: 100%; border: 1.5px solid rgba(244, 237, 224, 0.35); overflow: hidden; border-radius: 3px; transform-origin: left center; }
    .list { border-top: 1.5px solid rgba(244, 237, 224, 0.26); border-bottom: 1.5px solid rgba(244, 237, 224, 0.26); }
    .lang-row { display: grid; grid-template-columns: 340px 1fr 130px; align-items: center; gap: 20px; padding: 40px 0; border-bottom: 1px solid rgba(244, 237, 224, 0.14); }
    .lang-row:last-child { border-bottom: none; }
    .lang-left { display: flex; align-items: center; gap: 16px; }
    .lang-idx { font-family: "IBM Plex Mono", monospace; font-size: 24px; color: #C6BEB0; }
    .lang-dot { width: 18px; height: 18px; border-radius: 3px; flex-shrink: 0; }
    .lang-name { font-size: 36px; font-weight: 600; color: #F4EDE0; }
    .lang-track { height: 18px; background: rgba(244, 237, 224, 0.12); border-radius: 3px; overflow: hidden; }
    .lang-fill { height: 100%; border-radius: 3px; transform-origin: left center; }
    .lang-pct { font-family: "IBM Plex Mono", monospace; font-size: 30px; font-weight: 600; text-align: right; color: #F4EDE0; }
    .foot { font-family: "IBM Plex Mono", monospace; font-size: 26px; color: #C6BEB0; }
  `)}</style>
  <div id="root" data-composition-id="languages" data-width="1080" data-height="1920">
    <div id="slg-card" class="frame">
      <div id="slg-mast" class="mast"><span class="acc">${ghSvg(28)}<span>TOP LANGUAGES</span></span><span class="mut">V / VII</span></div>
      <div>
        <div id="slg-title" class="title">Tongues chosen<br/>by craft.</div>
        <div id="slg-sub" class="sub">Active across ${Math.max(s.languages.length, 1)} GitHub languages.</div>
      </div>
      <div id="slg-stack" class="stack">${langStack}</div>
      <div class="list">${langRows || '<div class="lang-row"><span class="lang-name">No language data</span></div>'}</div>
      <div id="slg-foot" class="foot">Weighted by active repos &amp; ${s.year} commits.</div>
    </div>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    tl.fromTo("#slg-card", { opacity: 0 }, { opacity: 1, duration: 0.35 }, 0.0);
    tl.fromTo("#slg-mast", { opacity: 0, y: -12 }, { opacity: 1, y: 0, duration: 0.38 }, 0.08);
    tl.fromTo("#slg-title", { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.52, ease: "power3.out" }, 0.18);
    tl.fromTo("#slg-sub", { opacity: 0 }, { opacity: 1, duration: 0.4 }, 0.4);
    tl.fromTo("#slg-stack", { scaleX: 0 }, { scaleX: 1, duration: 0.85, ease: "power3.out" }, 0.5);
    for (let i = 0; i < 5; i++) {
      const r = document.getElementById("slg-r-" + i);
      const f = document.getElementById("slg-f-" + i);
      if (r) tl.fromTo(r, { opacity: 0, x: -20 }, { opacity: 1, x: 0, duration: 0.48, ease: "power3.out" }, 0.72 + i * 0.16);
      if (f) tl.fromTo(f, { scaleX: 0 }, { scaleX: 1, duration: 0.65, ease: "power3.out" }, 0.84 + i * 0.16);
    }
    tl.fromTo("#slg-foot", { opacity: 0 }, { opacity: 1, duration: 0.4 }, 1.9);
    tl.to("#slg-card", { opacity: 0, y: -14, duration: 0.35, ease: "power2.in" }, 3.55);
    window.__timelines = window.__timelines || {};
    window.__timelines["languages"] = tl;
  </script>
</template>`
  );

  // Scene 6: Repositories
  fs.writeFileSync(
    path.join(buildDir, 'compositions/projects.html'),
    `<template>
  <style>${sharedCss(`
    .hero { display: flex; align-items: baseline; gap: 28px; }
    .big { font-family: "Playfair Display", serif; font-size: 200px; line-height: 0.84; color: #F0875E; font-weight: 700; }
    .blbl { font-family: "Playfair Display", serif; font-size: 62px; line-height: 1.05; font-style: italic; color: #F4EDE0; }
    .list { border-top: 1.5px solid rgba(244, 237, 224, 0.26); border-bottom: 1.5px solid rgba(244, 237, 224, 0.26); padding: 18px 0; }
    .repo-row { padding: 30px 0; }
    .repo-top { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; margin-bottom: 16px; }
    .repo-name { font-family: "IBM Plex Mono", monospace; font-size: 32px; font-weight: 600; color: #F4EDE0; }
    .repo-meta { font-family: "IBM Plex Mono", monospace; font-size: 24px; color: #C6BEB0; }
    .repo-track { height: 12px; background: rgba(244, 237, 224, 0.12); border-radius: 3px; overflow: hidden; }
    .repo-fill { height: 100%; background: #F0875E; transform-origin: left center; }
    .cats { font-family: "IBM Plex Mono", monospace; font-size: 28px; color: #C6BEB0; line-height: 1.5; }
    .cats strong { color: #F4EDE0; }
  `)}</style>
  <div id="root" data-composition-id="projects" data-width="1080" data-height="1920">
    <div id="spj-card" class="frame">
      <div id="spj-mast" class="mast"><span class="acc">${ghSvg(28)}<span>REPOSITORIES</span></span><span class="mut">VI / VII</span></div>
      <div id="spj-hero" class="hero">
        <div class="big">${s.reposCreatedInYear}</div>
        <div class="blbl">new repos<br/>pushed in ${s.year}.</div>
      </div>
      <div class="list">${repoRows}</div>
      <div id="spj-cats" class="cats">${topCats || `${s.reposActiveInYear} active repositories in ${s.year}`}</div>
    </div>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    tl.fromTo("#spj-card", { opacity: 0 }, { opacity: 1, duration: 0.35 }, 0.0);
    tl.fromTo("#spj-mast", { opacity: 0, y: -12 }, { opacity: 1, y: 0, duration: 0.38 }, 0.08);
    tl.fromTo("#spj-hero", { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.55, ease: "power3.out" }, 0.18);
    for (let i = 0; i < 5; i++) {
      const r = document.getElementById("spj-r-" + i);
      const f = document.getElementById("spj-f-" + i);
      if (r) tl.fromTo(r, { opacity: 0, x: -18 }, { opacity: 1, x: 0, duration: 0.44, ease: "power3.out" }, 0.55 + i * 0.16);
      if (f) tl.fromTo(f, { scaleX: 0 }, { scaleX: 1, duration: 0.58, ease: "power3.out" }, 0.65 + i * 0.16);
    }
    tl.fromTo("#spj-cats", { opacity: 0 }, { opacity: 1, duration: 0.42 }, 1.75);
    tl.to("#spj-card", { opacity: 0, y: -14, duration: 0.35, ease: "power2.in" }, 3.55);
    window.__timelines = window.__timelines || {};
    window.__timelines["projects"] = tl;
  </script>
</template>`
  );

  // Scene 7: Outro Poster
  fs.writeFileSync(
    path.join(buildDir, 'compositions/outro.html'),
    `<template>
  <style>${sharedCss(`
    .id { display: flex; align-items: center; gap: 24px; }
    .av { width: 112px; height: 112px; border-radius: 10px; border: 1.5px solid rgba(244, 237, 224, 0.65); object-fit: cover; }
    .nm { font-family: "Playfair Display", serif; font-size: 52px; font-weight: 700; line-height: 1.05; color: #F4EDE0; }
    .hd { margin-top: 8px; font-family: "IBM Plex Mono", monospace; font-size: 28px; color: #C6BEB0; }
    .plbl { font-family: "IBM Plex Mono", monospace; font-size: 26px; font-weight: 600; color: #F0875E; letter-spacing: 0.06em; }
    .pt { margin-top: 14px; font-family: "Playfair Display", serif; font-size: 102px; line-height: 0.96; font-weight: 700; font-style: italic; color: #F4EDE0; }
    .ptag { margin-top: 24px; font-size: 33px; color: #C6BEB0; line-height: 1.35; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; border-top: 1.5px solid rgba(244, 237, 224, 0.28); border-bottom: 1.5px solid rgba(244, 237, 224, 0.28); }
    .cell { padding: 38px 18px 38px 0; border-bottom: 1px solid rgba(244, 237, 224, 0.16); }
    .cell:nth-child(even) { padding-left: 30px; padding-right: 0; border-left: 1px solid rgba(244, 237, 224, 0.16); }
    .cell:nth-child(3), .cell:nth-child(4) { border-bottom: none; }
    .cl { font-family: "IBM Plex Mono", monospace; font-size: 23px; color: #C6BEB0; }
    .cv { margin-top: 12px; font-family: "Playfair Display", serif; font-size: 74px; font-weight: 700; line-height: 1; color: #F4EDE0; }
    .cv-acc { color: #F0875E; }
    .stack { height: 28px; display: flex; width: 100%; border-radius: 3px; overflow: hidden; transform-origin: left center; }
    .foot { display: flex; justify-content: space-between; align-items: center; border-top: 1.5px solid rgba(244, 237, 224, 0.28); padding-top: 28px; }
    .brand { font-family: "Playfair Display", serif; font-size: 44px; font-weight: 700; color: #F4EDE0; display: inline-flex; align-items: center; gap: 16px; }
    .cmd { font-family: "IBM Plex Mono", monospace; font-size: 26px; color: #C6BEB0; }
  `)}</style>
  <div id="root" data-composition-id="outro" data-width="1080" data-height="1920">
    <div id="sou-card" class="frame">
      <div class="mast"><span class="acc">${ghSvg(28)}<span>UNSTASH · GITHUB ${s.year}</span></span><span class="mut">@${safeUser}</span></div>
      <div id="sou-id" class="id">
        <img class="av" src="${avatarSrc}" alt="${safeUser}" />
        <div>
          <div class="nm">${safeName}</div>
          <div class="hd">${fmt(s.followers)} followers · ${fmt(s.totalRepos)} repos</div>
        </div>
      </div>
      <div id="sou-pw">
        <div class="plbl">${s.year} GITHUB PERSONA</div>
        <div class="pt">${personaLineA}<br/>${personaLineB}</div>
        <div class="ptag">${personaTagline}</div>
      </div>
      <div id="sou-grid" class="grid">
        <div class="cell"><div class="cl">${hasGql ? 'CONTRIBUTIONS' : 'TOTAL STARS'}</div><div class="cv cv-acc">${fmt(hasGql ? s.totalContributions : s.starsTotal)}</div></div>
        <div class="cell"><div class="cl">${hasGql ? 'LONGEST STREAK' : 'ACTIVE REPOS'}</div><div class="cv">${hasGql ? `${s.streaks.longestStreak} d` : fmt(s.reposActiveInYear)}</div></div>
        <div class="cell"><div class="cl">NEW REPOS</div><div class="cv">${fmt(s.reposCreatedInYear)}</div></div>
        <div class="cell"><div class="cl">PULL REQUESTS</div><div class="cv">${fmt(s.prs)}</div></div>
      </div>
      <div id="sou-stack" class="stack">${langStack}</div>
      <div id="sou-foot" class="foot">
        <span class="brand">${ghSvg(34)}<span>Unstash</span></span>
        <span class="cmd">git stash pop --year=${s.year}</span>
      </div>
    </div>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    tl.fromTo("#sou-card", { opacity: 0, scale: 0.96 }, { opacity: 1, scale: 1, duration: 0.55, ease: "power3.out" }, 0.06);
    tl.fromTo("#sou-id", { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 0.45 }, 0.25);
    tl.fromTo("#sou-pw", { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.58, ease: "power3.out" }, 0.45);
    tl.fromTo("#sou-grid", { opacity: 0, y: 22 }, { opacity: 1, y: 0, duration: 0.58 }, 0.72);
    tl.fromTo("#sou-stack", { scaleX: 0 }, { scaleX: 1, duration: 0.75, ease: "power3.out" }, 1.0);
    tl.fromTo("#sou-foot", { opacity: 0 }, { opacity: 1, duration: 0.4 }, 1.3);
    window.__timelines = window.__timelines || {};
    window.__timelines["outro"] = tl;
  </script>
</template>`
  );
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help || !opts.username) {
    printHelp();
    process.exit(opts.help ? 0 : 1);
  }
  if (!/^[a-zA-Z0-9-]+$/.test(opts.username)) {
    throw new Error('Invalid GitHub username. Use letters, numbers, and hyphens only.');
  }

  console.log(`Fetching GitHub data for @${opts.username} (${opts.year})...`);
  const summary = await fetchSummary(opts.username, opts.year);
  console.log(`Source: ${summary.source.toUpperCase()} (${summary.reposActiveInYear} active repos, ${summary.reposCreatedInYear} new in ${opts.year})`);

  const repoRoot = process.cwd();
  const buildDir = path.join(repoRoot, '.unstash-build', `${summary.username}-${summary.year}`);
  const outPath = opts.out
    ? path.resolve(opts.out)
    : path.join(repoRoot, 'out', `unstash-${summary.username}-${summary.year}.mp4`);

  fs.rmSync(buildDir, { recursive: true, force: true });
  fs.mkdirSync(path.join(buildDir, 'assets'), { recursive: true });
  fs.mkdirSync(path.dirname(outPath), { recursive: true });

  const avatarSrc = await saveAvatar(summary.avatarUrl, path.join(buildDir, 'assets/avatar.jpg'), summary.username);
  buildCompositionProject(summary, buildDir, avatarSrc);
  console.log(`Generated HyperFrames project at ${buildDir}`);

  if (opts.skipRender) {
    console.log('Skipping MP4 render (--skip-render).');
    return;
  }

  console.log(`Rendering 28s 9:16 MP4 (${opts.quality}) -> ${outPath}`);
  const result = spawnSync(
    'npx',
    ['--yes', 'hyperframes', 'render', '--quality', opts.quality, '-o', outPath],
    {
      cwd: buildDir,
      stdio: 'inherit',
      env: { ...process.env, HYPERFRAMES_NO_TELEMETRY: '1' },
    }
  );
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
  console.log(`Done: ${outPath}`);
}

main().catch((err) => {
  console.error(err?.message || String(err));
  process.exit(1);
});
