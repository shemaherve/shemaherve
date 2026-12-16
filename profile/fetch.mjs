import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const profile = `query Profile($login:String!) {
  user(login:$login) {
    login
    followers { totalCount }
    contributionsCollection {
      totalCommitContributions totalPullRequestContributions totalIssueContributions
      contributionCalendar {
        totalContributions
        weeks { contributionDays { date contributionCount contributionLevel } }
      }
    }
  }
}`;

const languages = `{
  pageInfo { hasNextPage endCursor }
  edges { size node { name } }
}`;
const repositories = `query Repositories($login:String!, $after:String) {
  user(login:$login) {
    repositories(first:50, after:$after, privacy:PUBLIC, ownerAffiliations:[OWNER],
                 orderBy:{field:NAME, direction:ASC}) {
      pageInfo { hasNextPage endCursor }
      nodes {
        name stargazerCount
        languages(first:100) ${languages}
      }
    }
  }
}`;
const moreLanguages = `query MoreLanguages($login:String!, $repo:String!, $after:String!) {
  repository(owner:$login, name:$repo) { languages(first:100, after:$after) ${languages} }
}`;

async function graphql(query, variables) {
  const response = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
      'Content-Type': 'application/json',
      'User-Agent': 'square-profile'
    },
    body: JSON.stringify({ query, variables }),
    signal: AbortSignal.timeout(30000)
  });
  if (!response.ok) throw Error(`GitHub HTTP ${response.status} ${response.statusText}`);
  const { data, errors } = await response.json();
  if (errors?.length) throw Error(errors.map(e => e.message).join('\n'));
  return data;
}

export async function collect(login, request = graphql) {
  const { user } = await request(profile, { login });
  if (!user) throw Error(`GitHub user not found: ${login}`);
  const { contributionCalendar: calendar, ...activity } = user.contributionsCollection;
  const data = {
    username: user.login,
    commits: activity.totalCommitContributions,
    prs: activity.totalPullRequestContributions,
    issues: activity.totalIssueContributions,
    followers: user.followers.totalCount,
    repos: 0, stars: 0,
    languages: Object.create(null),
    total: calendar.totalContributions,
    days: calendar.weeks.flatMap(week => week.contributionDays.map(day => ({
      date: day.date, count: day.contributionCount,
      level: ['NONE', 'FIRST_QUARTILE', 'SECOND_QUARTILE', 'THIRD_QUARTILE', 'FOURTH_QUARTILE']
        .indexOf(day.contributionLevel)
    })))
  };

  let after = null;
  do {
    const page = (await request(repositories, { login, after })).user.repositories;
    for (const repo of page.nodes) {
      data.repos++;
      data.stars += repo.stargazerCount;
      let langs = repo.languages;
      while (langs) {
        for (const { node, size } of langs.edges) {
          data.languages[node.name] = (data.languages[node.name] ?? 0) + size;
        }
        if (!langs.pageInfo.hasNextPage) break;
        const variables = { login, repo: repo.name, after: langs.pageInfo.endCursor };
        langs = (await request(moreLanguages, variables)).repository.languages;
      }
    }
    after = page.pageInfo.hasNextPage ? page.pageInfo.endCursor : null;
  } while (after);
  return data;
}

async function main() {
  if (!process.env.GITHUB_TOKEN) {
    console.log('GITHUB_TOKEN is unset. Skipping fetch. Render will use saved data or labeled samples.');
    return;
  }
  const { username } = JSON.parse(await readFile(new URL('config.json', import.meta.url)));
  const data = await collect(username);
  const dir = new URL('data/', import.meta.url);
  await mkdir(dir, { recursive: true });
  await writeFile(new URL('github.json', dir), JSON.stringify(data, null, 2) + '\n');
  console.log(`Fetched ${data.days.length} days and ${data.repos} public repositories for @${data.username}.`);
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) await main();
