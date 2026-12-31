import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeCategories,
  computeLanguageStats,
  computeStreaks,
  determinePersona,
} from '../src/lib/analytics.ts';

test('computeStreaks finds longest, current, active days, and busiest month', () => {
  const days = [
    { date: '2026-01-01', count: 2, level: 1 },
    { date: '2026-01-02', count: 3, level: 2 },
    { date: '2026-01-03', count: 1, level: 1 },
    { date: '2026-01-04', count: 0, level: 0 },
    { date: '2026-01-05', count: 0, level: 0 },
    { date: '2026-02-10', count: 12, level: 4 },
    { date: '2026-02-11', count: 4, level: 2 },
    { date: '2026-02-12', count: 0, level: 0 },
  ];

  const stats = computeStreaks(days, 2026);
  assert.equal(stats.longestStreak, 3);
  assert.equal(stats.longestStart, '2026-01-01');
  assert.equal(stats.longestEnd, '2026-01-03');
  assert.equal(stats.currentStreak, 2);
  assert.equal(stats.activeDays, 5);
  assert.equal(stats.busiestDay?.date, '2026-02-10');
  assert.equal(stats.busiestMonth?.month, 1); // Feb (0-indexed)
});

test('computeLanguageStats aggregates percentages descending', () => {
  const repos = [
    { name: 'a', fullName: 'u/a', htmlUrl: '', description: null, language: 'TypeScript', topics: [], stars: 1, forks: 0, openIssues: 0, sizeKb: 100, isFork: false, isPrivate: false, createdAt: '2026-01-01', pushedAt: '2026-01-02', updatedAt: '2026-01-02', defaultBranch: 'main', commitsInYear: 50 },
    { name: 'b', fullName: 'u/b', htmlUrl: '', description: null, language: 'TypeScript', topics: [], stars: 0, forks: 0, openIssues: 0, sizeKb: 50, isFork: false, isPrivate: false, createdAt: '2026-01-01', pushedAt: '2026-01-02', updatedAt: '2026-01-02', defaultBranch: 'main', commitsInYear: 20 },
    { name: 'c', fullName: 'u/c', htmlUrl: '', description: null, language: 'Rust', topics: [], stars: 5, forks: 0, openIssues: 0, sizeKb: 200, isFork: false, isPrivate: false, createdAt: '2026-01-01', pushedAt: '2026-01-02', updatedAt: '2026-01-02', defaultBranch: 'main', commitsInYear: 10 },
  ];

  const langs = computeLanguageStats(repos);
  assert.equal(langs[0].name, 'TypeScript');
  assert.equal(langs[0].count, 2);
  assert.equal(langs[1].name, 'Rust');
  assert.ok(langs[0].percent > langs[1].percent);
});

test('computeCategories classifies repositories by keywords and languages', () => {
  const repos = [
    { name: 'fast-grep-cli', fullName: 'u/fast-grep-cli', htmlUrl: '', description: 'A fast terminal tool', language: 'Rust', topics: ['cli'], stars: 0, forks: 0, openIssues: 0, sizeKb: 10, isFork: false, isPrivate: false, createdAt: '2026-01-01', pushedAt: '2026-01-02', updatedAt: '2026-01-02', defaultBranch: 'main' },
    { name: 'mcp-agent', fullName: 'u/mcp-agent', htmlUrl: '', description: 'LLM agent automation', language: 'TypeScript', topics: ['ai'], stars: 0, forks: 0, openIssues: 0, sizeKb: 10, isFork: false, isPrivate: false, createdAt: '2026-01-01', pushedAt: '2026-01-02', updatedAt: '2026-01-02', defaultBranch: 'main' },
  ];

  const categories = computeCategories(repos);
  const ids = categories.map((c) => c.id);
  assert.ok(ids.includes('cli'));
  assert.ok(ids.includes('ai'));
});

test('determinePersona assigns streak keeper for 60+ day streak', () => {
  const persona = determinePersona({
    streaks: {
      longestStreak: 72,
      longestStart: '2026-01-01',
      longestEnd: '2026-03-13',
      currentStreak: 12,
      currentStart: '2026-12-20',
      currentEnd: '2026-12-31',
      activeDays: 200,
      totalDays: 365,
      activeRatio: 200 / 365,
      busiestDay: { date: '2026-02-01', count: 20 },
      busiestMonth: { month: 1, label: 'Feb', count: 140 },
      weekdayTotals: [10, 30, 35, 30, 25, 20, 10],
      monthlyTotals: new Array(12).fill(20),
      longestBreak: 5,
    },
    languages: [],
    reposCreatedCount: 5,
    prsCreated: 10,
    starsEarnedTotal: 10,
    totalContributions: 500,
    weekdayTotals: [10, 30, 35, 30, 25, 20, 10],
  });

  assert.equal(persona.id, 'streak-machine');
});
