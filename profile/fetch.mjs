import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const ROOT_DIR = path.resolve(__dirname, '..');
export const CONFIG_PATH = path.join(ROOT_DIR, 'profile', 'config.json');
export const DATA_DIR = path.join(ROOT_DIR, 'profile', 'data');
export const DATA_PATH = path.join(DATA_DIR, 'github.json');

const GRAPHQL_ENDPOINT = 'https://api.github.com/graphql';

const USER_QUERY = `
query ProfileStats($login: String!, $repoCursor: String) {
  user(login: $login) {
    login
    name
    url
    createdAt
    followers { totalCount }
    following { totalCount }
    issues { totalCount }
    pullRequests { totalCount }
    repositoriesContributedTo(
      first: 1
      contributionTypes: [COMMIT, ISSUE, PULL_REQUEST, REPOSITORY]
      privacy: PUBLIC
    ) {
      totalCount
    }
    repositories(
      first: 100
      after: $repoCursor
      ownerAffiliations: OWNER
      isFork: false
      privacy: PUBLIC
      orderBy: { field: STARGAZERS, direction: DESC }
    ) {
      totalCount
      pageInfo {
        hasNextPage
        endCursor
      }
      nodes {
        name
        url
        stargazerCount
        forkCount
        isArchived
        languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
          edges {
            size
            node {
              name
              color
            }
          }
        }
      }
    }
    contributionsCollection {
      totalCommitContributions
      restrictedContributionsCount
      totalIssueContributions
      totalPullRequestContributions
      totalPullRequestReviewContributions
      totalRepositoryContributions
      contributionCalendar {
        totalContributions
        weeks {
          firstDay
          contributionDays {
            date
            contributionCount
            weekday
            color
          }
        }
      }
    }
  }
}
`;

export async function loadConfig(configPath = CONFIG_PATH) {
  const raw = await fs.readFile(configPath, 'utf8');
  return JSON.parse(raw);
}

export async function resolveAvatarPath(config, rootDir = ROOT_DIR) {
  const candidates = config?.profile?.avatarCandidates ?? [
    'profile/avatar.jpg',
    'profile/avatar.jpg.jpeg',
    'profile/avatar.jpeg',
    'profile/avatar.png',
    'profile/avatar.webp',
  ];

  for (const relPath of candidates) {
    const absPath = path.join(rootDir, relPath);
    try {
      const stat = await fs.stat(absPath);
      if (stat.isFile()) {
        return { absPath, relPath };
      }
    } catch {
      // Try next candidate
    }
  }
  return null;
}

export function formatIsoDate(date) {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function computeStreaks(weeks = [], referenceDateStr = null) {
  const days = [];
  for (const week of weeks) {
    for (const day of week.contributionDays ?? []) {
      days.push({
        date: day.date,
        count: Number(day.contributionCount ?? 0),
        weekday: Number(day.weekday ?? 0),
      });
    }
  }
  days.sort((a, b) => a.date.localeCompare(b.date));

  if (days.length === 0) {
    return {
      currentStreak: 0,
      currentStreakStart: null,
      currentStreakEnd: null,
      longestStreak: 0,
      longestStreakStart: null,
      longestStreakEnd: null,
      activeDays: 0,
      totalDays: 0,
      bestDayCount: 0,
      bestDayDate: null,
      averagePerActiveDay: 0,
    };
  }

  let activeDays = 0;
  let totalCount = 0;
  let bestDayCount = 0;
  let bestDayDate = null;

  let longestStreak = 0;
  let longestStreakStart = null;
  let longestStreakEnd = null;
  let runLen = 0;
  let runStart = null;

  for (const day of days) {
    totalCount += day.count;
    if (day.count > 0) {
      activeDays += 1;
      if (day.count > bestDayCount) {
        bestDayCount = day.count;
        bestDayDate = day.date;
      }
      if (runLen === 0) {
        runStart = day.date;
      }
      runLen += 1;
      if (runLen > longestStreak) {
        longestStreak = runLen;
        longestStreakStart = runStart;
        longestStreakEnd = day.date;
      }
    } else {
      runLen = 0;
      runStart = null;
    }
  }

  // Current streak walks backwards from the latest day on/before referenceDateStr.
  // If today has 0 contributions so far, allow the streak ending yesterday to remain active.
  let endIndex = days.length - 1;
  if (referenceDateStr) {
    while (endIndex >= 0 && days[endIndex].date > referenceDateStr) {
      endIndex -= 1;
    }
  }
  if (endIndex >= 0 && days[endIndex].count === 0) {
    const yesterdayIndex = endIndex - 1;
    if (yesterdayIndex >= 0 && days[yesterdayIndex].count > 0) {
      endIndex = yesterdayIndex;
    }
  }

  let currentStreak = 0;
  let currentStreakStart = null;
  let currentStreakEnd = null;
  if (endIndex >= 0 && days[endIndex].count > 0) {
    currentStreakEnd = days[endIndex].date;
    let idx = endIndex;
    while (idx >= 0 && days[idx].count > 0) {
      currentStreakStart = days[idx].date;
      currentStreak += 1;
      idx -= 1;
    }
  }

  return {
    currentStreak,
    currentStreakStart,
    currentStreakEnd,
    longestStreak,
    longestStreakStart,
    longestStreakEnd,
    activeDays,
    totalDays: days.length,
    bestDayCount,
    bestDayDate,
    averagePerActiveDay: activeDays > 0 ? Number((totalCount / activeDays).toFixed(1)) : 0,
  };
}

export function aggregateLanguages(repositories = [], limit = 6) {
  const totals = new Map();
  for (const repo of repositories) {
    if (!repo || repo.isPrivate) continue;
    for (const edge of repo.languages?.edges ?? []) {
      const name = edge?.node?.name;
      const size = Number(edge?.size ?? 0);
      if (!name || size <= 0) continue;
      const prev = totals.get(name) ?? { name, size: 0, githubColor: edge?.node?.color ?? null };
      prev.size += size;
      totals.set(name, prev);
    }
  }

  const sorted = [...totals.values()].sort((a, b) => b.size - a.size);
  const grandTotal = sorted.reduce((acc, item) => acc + item.size, 0);
  if (grandTotal <= 0) {
    return [];
  }

  const head = sorted.slice(0, limit);
  const tail = sorted.slice(limit);
  const entries = head.map((item) => ({
    name: item.name,
    bytes: item.size,
    percent: Number(((item.size / grandTotal) * 100).toFixed(1)),
    githubColor: item.githubColor,
  }));

  if (tail.length > 0) {
    const otherBytes = tail.reduce((acc, item) => acc + item.size, 0);
    entries.push({
      name: 'Other',
      bytes: otherBytes,
      percent: Number(((otherBytes / grandTotal) * 100).toFixed(1)),
      githubColor: null,
    });
  }

  return entries;
}

export function buildSampleData(username = 'vabhi4331', reason = 'No GITHUB_TOKEN provided') {
  // Deterministic PRNG for stable, reproducible clearly labeled sample preview data
  let seed = 43312026;
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0x100000000;
  };

  const today = new Date();
  const endUtc = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));
  const endWeekday = endUtc.getUTCDay();
  const totalWeeks = 53;
  const startUtc = new Date(endUtc);
  startUtc.setUTCDate(startUtc.getUTCDate() - ((totalWeeks - 1) * 7 + endWeekday));

  const weeks = [];
  let totalContributions = 0;

  for (let w = 0; w < totalWeeks; w += 1) {
    const weekStart = new Date(startUtc);
    weekStart.setUTCDate(weekStart.getUTCDate() + w * 7);
    const contributionDays = [];
    for (let d = 0; d < 7; d += 1) {
      const date = new Date(weekStart);
      date.setUTCDate(date.getUTCDate() + d);
      if (date > endUtc) continue;

      const r = nextRand();
      const wave = 0.5 + 0.5 * Math.sin((w / 52) * Math.PI * 3.2 + d * 0.25);
      let count = 0;
      const isRecentStreak = w === totalWeeks - 1 || (w === totalWeeks - 2 && d >= 2);
      if (isRecentStreak) {
        count = 1 + Math.floor(nextRand() * 6);
      } else if (r < 0.28 + wave * 0.34) {
        const intensity = nextRand();
        if (intensity < 0.42) count = 1 + Math.floor(nextRand() * 2);
        else if (intensity < 0.72) count = 3 + Math.floor(nextRand() * 3);
        else if (intensity < 0.9) count = 6 + Math.floor(nextRand() * 4);
        else count = 10 + Math.floor(nextRand() * 6);
      }

      totalContributions += count;
      contributionDays.push({
        date: formatIsoDate(date),
        contributionCount: count,
        weekday: date.getUTCDay(),
        color: null,
      });
    }
    weeks.push({
      firstDay: formatIsoDate(weekStart),
      contributionDays,
    });
  }

  const streaks = computeStreaks(weeks, formatIsoDate(endUtc));

  return {
    schemaVersion: 1,
    isSample: true,
    sampleReason: reason,
    fetchedAt: new Date().toISOString(),
    source: 'sample-preview',
    user: {
      login: username,
      name: 'Abhishek Verma',
      url: `https://github.com/${username}`,
      followers: 12,
      following: 18,
    },
    stats: {
      totalContributions,
      commits: Math.round(totalContributions * 0.78),
      publicRepos: 8,
      totalStars: 14,
      totalForks: 3,
      pullRequests: 11,
      issues: 6,
      contributedTo: 5,
      followers: 12,
    },
    languages: [
      { name: 'Python', bytes: 42000, percent: 31.2, githubColor: '#3572A5' },
      { name: 'TypeScript', bytes: 30000, percent: 22.3, githubColor: '#3178c6' },
      { name: 'JavaScript', bytes: 24000, percent: 17.8, githubColor: '#f1e05a' },
      { name: 'Lua', bytes: 17000, percent: 12.6, githubColor: '#000080' },
      { name: 'C++', bytes: 12000, percent: 8.9, githubColor: '#f34b7d' },
      { name: 'CSS', bytes: 9700, percent: 7.2, githubColor: '#663399' },
    ],
    calendar: {
      totalContributions,
      weeks,
    },
    streaks,
    verifiedRepos: {},
  };
}

async function fetchGraphQL(token, query, variables) {
  const response = await fetch(GRAPHQL_ENDPOINT, {
    method: 'POST',
    headers: {
      Authorization: `bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': 'vabhi4331-profile-cards/1.0',
    },
    body: JSON.stringify({ query, variables }),
  });

  if (!response.ok) {
    throw new Error(`GitHub GraphQL HTTP ${response.status}`);
  }

  const payload = await response.json();
  if (Array.isArray(payload.errors) && payload.errors.length > 0) {
    const firstMsg = payload.errors[0]?.message ?? 'Unknown GraphQL error';
    throw new Error(`GitHub GraphQL error: ${firstMsg}`);
  }

  return payload.data;
}

export async function fetchRealGitHubData(username, token, configuredRepoNames = []) {
  const allRepos = [];
  let cursor = null;
  let userSnapshot = null;

  for (let page = 0; page < 10; page += 1) {
    const data = await fetchGraphQL(token, USER_QUERY, { login: username, repoCursor: cursor });
    const user = data?.user;
    if (!user) {
      throw new Error(`GitHub user "${username}" not found`);
    }
    if (!userSnapshot) {
      userSnapshot = user;
    }
    const repoNodes = user.repositories?.nodes ?? [];
    for (const repo of repoNodes) {
      if (repo) allRepos.push(repo);
    }
    if (!user.repositories?.pageInfo?.hasNextPage) {
      break;
    }
    cursor = user.repositories.pageInfo.endCursor;
  }

  const totalStars = allRepos.reduce((sum, r) => sum + Number(r.stargazerCount ?? 0), 0);
  const totalForks = allRepos.reduce((sum, r) => sum + Number(r.forkCount ?? 0), 0);
  const cc = userSnapshot.contributionsCollection;
  const calendar = cc.contributionCalendar;
  const weeks = calendar?.weeks ?? [];
  const streaks = computeStreaks(weeks, formatIsoDate(new Date()));
  const languages = aggregateLanguages(allRepos, 6);

  const verifiedRepos = {};
  const wanted = new Set(configuredRepoNames.filter(Boolean).map((n) => n.toLowerCase()));
  for (const repo of allRepos) {
    if (wanted.has(repo.name.toLowerCase())) {
      verifiedRepos[repo.name] = {
        name: repo.name,
        url: repo.url,
        stars: Number(repo.stargazerCount ?? 0),
        forks: Number(repo.forkCount ?? 0),
      };
    }
  }

  return {
    schemaVersion: 1,
    isSample: false,
    sampleReason: null,
    fetchedAt: new Date().toISOString(),
    source: 'github-graphql',
    user: {
      login: userSnapshot.login,
      name: userSnapshot.name ?? userSnapshot.login,
      url: userSnapshot.url,
      followers: Number(userSnapshot.followers?.totalCount ?? 0),
      following: Number(userSnapshot.following?.totalCount ?? 0),
    },
    stats: {
      totalContributions: Number(calendar?.totalContributions ?? 0),
      commits:
        Number(cc.totalCommitContributions ?? 0) + Number(cc.restrictedContributionsCount ?? 0),
      publicRepos: Number(userSnapshot.repositories?.totalCount ?? allRepos.length),
      totalStars,
      totalForks,
      pullRequests: Number(userSnapshot.pullRequests?.totalCount ?? 0),
      issues: Number(userSnapshot.issues?.totalCount ?? 0),
      contributedTo: Number(userSnapshot.repositoriesContributedTo?.totalCount ?? 0),
      followers: Number(userSnapshot.followers?.totalCount ?? 0),
    },
    languages,
    calendar: {
      totalContributions: Number(calendar?.totalContributions ?? 0),
      weeks,
    },
    streaks,
    verifiedRepos,
  };
}

async function runCli() {
  const args = new Set(process.argv.slice(2));
  const forceSample = args.has('--sample');
  const strict = args.has('--strict') || process.env.GITHUB_ACTIONS === 'true';

  const config = await loadConfig();
  const username = config.github?.username;
  if (!username) {
    throw new Error('Missing github.username in profile/config.json');
  }

  const configuredRepoNames = (config.projects ?? [])
    .map((project) => project.repoName)
    .filter(Boolean);

  await fs.mkdir(DATA_DIR, { recursive: true });

  const token = process.env.GITHUB_TOKEN?.trim() || '';
  let dataset;

  if (forceSample) {
    dataset = buildSampleData(username, 'Generated with --sample flag');
    console.log(`[fetch] Wrote SAMPLE preview data for @${username} (--sample).`);
  } else if (!token) {
    if (strict) {
      throw new Error(
        'GITHUB_TOKEN is required in strict/CI mode. Set GITHUB_TOKEN or pass --sample locally.',
      );
    }
    dataset = buildSampleData(username, 'GITHUB_TOKEN not set in local environment');
    console.log(
      `[fetch] GITHUB_TOKEN not found; wrote clearly labeled SAMPLE data for @${username}.`,
    );
  } else {
    try {
      dataset = await fetchRealGitHubData(username, token, configuredRepoNames);
      console.log(
        `[fetch] Fetched LIVE GitHub GraphQL stats for @${dataset.user.login} (${dataset.stats.totalContributions} contributions, ${dataset.stats.publicRepos} public repos).`,
      );
    } catch (error) {
      const safeMsg = error instanceof Error ? error.message : 'Unknown error';
      if (strict) {
        throw new Error(`Failed to fetch live GitHub data: ${safeMsg}`);
      }
      dataset = buildSampleData(username, `Live API unavailable (${safeMsg})`);
      console.warn(`[fetch] ${safeMsg}; wrote clearly labeled SAMPLE fallback data.`);
    }
  }

  await fs.writeFile(DATA_PATH, `${JSON.stringify(dataset, null, 2)}\n`, 'utf8');
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename);
if (isDirectRun) {
  runCli().catch((err) => {
    console.error(`[fetch] ERROR: ${err instanceof Error ? err.message : String(err)}`);
    process.exit(1);
  });
}
