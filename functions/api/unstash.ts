// Optional Cloudflare Pages Function: set GITHUB_TOKEN as a secret to enable
// zero-login GraphQL heatmaps and streak stats for public GitHub profiles.

interface Env {
  GITHUB_TOKEN?: string;
}

const QUERY = `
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
        repositoryTopics(first: 10) { nodes { topic { name } } }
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

export const onRequestGet = async (context: { request: Request; env: Env }): Promise<Response> => {
  const token = context.env.GITHUB_TOKEN;
  if (!token) {
    return new Response(JSON.stringify({ error: 'GITHUB_TOKEN not configured' }), {
      status: 501,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const url = new URL(context.request.url);
  const username = (url.searchParams.get('username') ?? '').trim();
  const year = Number(url.searchParams.get('year') ?? new Date().getUTCFullYear());

  if (!username || !/^[a-zA-Z0-9-]+$/.test(username)) {
    return new Response(JSON.stringify({ error: 'Invalid username' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }
  if (!Number.isInteger(year) || year < 2008 || year > 2100) {
    return new Response(JSON.stringify({ error: 'Invalid year' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const upstream = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': 'unstash-app',
    },
    body: JSON.stringify({
      query: QUERY,
      variables: {
        login: username,
        from: `${year}-01-01T00:00:00Z`,
        to: `${year}-12-31T23:59:59Z`,
      },
    }),
  });

  const body = await upstream.text();
  return new Response(body, {
    status: upstream.status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'public, max-age=900',
    },
  });
};
