import { test } from 'node:test';
import assert from 'node:assert/strict';
import { collect } from './fetch.mjs';
import { loadData, shares, streaks } from './metrics.mjs';
import { stats, languages, streak } from './charts.mjs';
import { stack } from './content.mjs';
import { themes } from './svg.mjs';
import { header, portrait } from './header.mjs';
import { readFile } from 'node:fs/promises';

test('GraphQL collects all public repo pages and language pages without double-counting', async () => {
  const pageInfo = endCursor => ({ hasNextPage: !!endCursor, endCursor });
  const langs = (name, size, cursor) => ({ edges: [{ node: { name }, size }], pageInfo: pageInfo(cursor) });
  const get = async (query, vars) => {
    assert.equal(vars.login, 'example');
    if (query.includes('query Profile')) {
      return { user: { login: 'Example', followers: { totalCount: 2 }, contributionsCollection: {
        totalCommitContributions: 1, totalPullRequestContributions: 0, totalIssueContributions: 0,
        contributionCalendar: { totalContributions: 1, weeks: [{ contributionDays: [
          { date: '2025-03-14', contributionCount: 1, contributionLevel: 'FIRST_QUARTILE' }
        ] }] }
      } } };
    }
    if (query.includes('query MoreLanguages')) {
      assert.equal(vars.after, 'languages-2');
      assert.equal(vars.repo, 'first');
      return { repository: { languages: langs('C++', 9) } };
    }
    assert.match(query, /privacy:PUBLIC/);
    const first = vars.after === null;
    if (!first) assert.equal(vars.after, 'repositories-2');
    const nodes = first ? [{ name: 'first', stargazerCount: 3, languages: langs('Go', 6, 'languages-2') }]
      : [{ name: 'second', stargazerCount: 2, languages: langs('Go', 1) }];
    return { user: { repositories: { nodes, pageInfo: pageInfo(first ? 'repositories-2' : null) } } };
  };
  const data = await collect('example', get);
  assert.deepEqual({ ...data.languages }, { Go: 7, 'C++': 9 });
  assert.deepEqual([data.repos, data.stars, data.followers, data.total, data.days[0].level], [2, 5, 2, 1, 1]);
});

test('streaks count calendar days, allow an unfinished today and break at gaps', () => {
  const days = [1, 4, 1, 0, 1, 0].map((count, i) => ({ date: '2024-02-2' + (i + 1), count }));
  assert.deepEqual(streaks(days), { longest: days.slice(0, 3), current: days.slice(4, 5) });
  assert.equal(streaks(days.slice(0, 3)).current.length, 3);
  assert.equal(streaks([days[0], days[2]]).longest.length, 1);
  assert.equal(streaks([...days, { date: '2024-02-27', count: 0 }]).current.length, 0);
  assert.deepEqual(streaks([]), { current: [], longest: [] });
});

test('language cells exactly match rounded shares, including small languages and ties', () => {
  assert.deepEqual(shares({}), []);
  assert.deepEqual(shares({ a: 1, b: 1, c: 1 }).map(p => p.pct), [34, 33, 33]);
  const result = shares({ a: 88, b: 43, c: 38, d: 37, e: 36, f: 34, g: 20 });
  assert.equal(result.at(-1).name, 'Other');
  assert.equal(result.reduce((sum, p) => sum + p.pct, 0), 100);
});

test('missing snapshot explicitly labels every data-driven card; real zeroes remain zeroes', async () => {
  const sample = await loadData('example', new URL('data/missing-fixture.json', import.meta.url));
  for (const draw of [stats, languages, streak]) {
    for (const t of Object.values(themes)) assert.match(draw(t, sample).body, />Sample data<\/text>/);
  }
  const empty = { days: [{ date: '2026-01-01', count: 0, level: 0 }], total: 0, followers: 0,
    stars: 0, commits: 0, prs: 0, issues: 0, repos: 0, languages: {} };
  const body = stats(themes.light, empty).body;
  assert.equal(body.match(/>0<\/text>/g).length, 5);
  assert.doesNotMatch(body, /NaN|Sample data|class="drop"/);
  assert.match(languages(themes.light, empty).body, /No language data/);
  assert.match(streak(themes.light, empty).body, />0 days</);
});

test('header uses 1600 cells and accepts an eight-letter name', async () => {
  const config = JSON.parse(await readFile(new URL('config.json', import.meta.url)));
  const pixels = await portrait(config.photo);
  assert.equal(pixels.length, 1600);
  assert(pixels.every(pixel => pixel >= -1 && pixel <= 6));
  const card = header(themes.dark, { ...config, name: 'ABCDEFGH' }, pixels);
  assert.match(card.body, /class="beam"/);
  assert.doesNotMatch(card.body, /NaN|undefined/);
});

test('account totals survive public refreshes without changing the actual calendar', () => {
  const data = {
    days: [{ date: '2026-12-16', count: 2, level: 1 }], total: 2,
    repos: 20, commits: 2, prs: 0, issues: 0, followers: 16, stars: 0
  };
  const totals = { repositories: 84, contributions: 1000 };
  for (const t of Object.values(themes)) {
    assert.match(stats(t, data, totals).body, />84<\/text>/);
    assert.match(stats(t, data, { repositories: null }).body, />20<\/text>/);
    const calendar = streak(t, data, totals);
    assert.match(calendar.body, />1,000<\/text>/);
    assert.match(calendar.alt, /Current streak: 1 day/);
    assert.match(streak(t, data).alt, /Contributions: 2 /);
  }
  assert.equal(data.total, 2);
  assert.equal(data.repos, 20);
});

test('featured technologies use brand colors without assigning framework percentages', () => {
  const tools = [
    { name: 'Go', icon: 'go' }, { name: 'PHP', icon: 'php' },
    { name: 'Node.js', icon: 'nodedotjs', with: { name: 'Express', icon: 'express' } }
  ];
  for (const theme of Object.values(themes)) {
    const tiles = stack(theme, { stack: tools });
    assert.match(tiles.alt, /Node.js with Express/);
    assert.equal(new Set([...tiles.body.matchAll(/<path fill="(#[A-F0-9]+)"/g)].map(m => m[1])).size, 4);
    const sample = { sample: true, languages: { Java: 100 } };
    const featured = languages(theme, sample, tools);
    assert.match(featured.body, />Go<\/text>/);
    assert.doesNotMatch(featured.body, /%|by bytes|Sample data|Java/);
    assert.match(languages(theme, sample, []).body, />100%<\/text>/);
  }
});
