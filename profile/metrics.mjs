import { readFile } from 'node:fs/promises';

export async function loadData(username, path = new URL('data/github.json', import.meta.url)) {
  try {
    const data = JSON.parse(await readFile(path));
    if (data.username.toLowerCase() === username.toLowerCase()) return data;
    console.warn('Saved data belongs to a different user.');
  } catch (e) {
    if (e.code !== 'ENOENT') throw e;
  }
  console.log('No matching GitHub snapshot. Using labeled sample data.');
  return sample();
}

// Fixed illustrative fixture. Never saved to data/github.json.
function sample() {
  const days = Array.from({ length: 365 }, (_, i) => {
    const date = new Date(Date.UTC(2025, 0, 1 + i)).toISOString().slice(0, 10);
    const level = i % 19 < 3 ? 0 : Math.floor(5 * Math.sin(i * 19.7) ** 2);
    return { date, count: level, level };
  });
  return {
    sample: true, days, total: days.reduce((sum, d) => sum + d.count, 0),
    commits: 370, prs: 38, issues: 16, repos: 23, stars: 92, followers: 42,
    languages: { JavaScript: 360, Python: 270, Java: 180, Go: 120, CSS: 70 }
  };
}

const dayMs = 86400000;
export function streaks(days) {
  let longest = [], run = [];
  for (const day of days) {
    const previous = run.at(-1);
    if (previous && Date.parse(day.date) - Date.parse(previous.date) !== dayMs) run = [];
    // Today can still receive contributions. Yesterday's streak lasts until today ends.
    if (!day.count && day === days.at(-1)) break;
    if (day.count) run.push(day);
    else run = [];
    if (run.length > longest.length) longest = run;
  }
  return { current: run, longest };
}

// Largest remainder rounding keeps the legend and the 100 cells in agreement.
export function shares(sizes) {
  const entries = Object.entries(sizes).filter(([, n]) => n > 0)
    .sort(([a, x], [b, y]) => y - x || a.localeCompare(b, 'en'));
  if (entries.length > 6) {
    const tail = entries.splice(5);
    entries.push(['Other', tail.reduce((sum, [, n]) => sum + n, 0)]);
  }
  const total = entries.reduce((sum, [, n]) => sum + n, 0);
  const parts = entries.map(([name, size]) => {
    const pct = size * 100 / total;
    return { name, pct: Math.floor(pct), remainder: pct % 1 };
  });
  const leftover = 100 - parts.reduce((sum, p) => sum + p.pct, 0);
  for (const p of [...parts].sort((a, b) => b.remainder - a.remainder).slice(0, leftover)) p.pct++;
  return parts.filter(p => p.pct);
}

export const month = date => new Date(date).toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' });
export function range(days) {
  if (!days.length) return '';
  const a = days[0].date, b = days.at(-1).date;
  const md = date => month(date) + ' ' + Number(date.slice(-2));
  const end = md(b) + ', ' + b.slice(0, 4);
  if (a === b) return end;
  const start = md(a) + (a.slice(0, 4) !== b.slice(0, 4) ? ', ' + a.slice(0, 4) : '');
  return start + ' – ' + end;
}
