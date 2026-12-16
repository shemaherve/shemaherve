import { Card, group, rect, series, square } from './svg.mjs';
import { month, range, shares, streaks } from './metrics.mjs';

const format = n => n.toLocaleString('en-US');

export function stats(t, data) {
  const columns = [
    ['Commits', data.commits], ['PRs', data.prs], ['Issues', data.issues],
    ['Stars', data.stars], ['Repos', data.repos]
  ];
  const details = columns.map(([label, n]) => `${label}: ${format(n)}`).join(', ');
  const card = new Card(t, 630, 390, `GitHub activity for ${range(data.days)} and public repository totals. ${details}, followers: ${format(data.followers)}`);
  card.heading('stats', 'GitHub stats', `${format(data.followers)} followers`, data.sample);
  const max = Math.max(1, ...columns.map(([, n]) => n));
  const s = t.squares;
  columns.forEach(([label, n], col) => {
    const rows = n === 0 ? 0 : Math.max(1, Math.round(10 * Math.log1p(n) / Math.log1p(max)));
    const x = 86 + col * 114, ms = 140 + col * 120;
    for (let row = 0; row < 10; row++) {
      const color = row < rows ? s[1 + Math.floor(row * 4 / rows)] : s[0];
      // Leave a band of negative space for the actual figure, including zeroes.
      if (row >= rows && row < rows + 2) continue;
      card.body += series(4, i => square(x - 38 + i * 20, 303 - row * 19, 16, color,
        row < rows ? 'drop' : 'pop', ms + row * 73 + i * 24, 3));
    }
    card.body += card.text(format(n), x, 312 - rows * 19, 31,
      { anchor: 'middle', max: 106, ms: ms + rows * 73 + 90 });
    card.body += card.text(label, x, 356, 22, { anchor: 'middle', color: t.muted, ms });
  });
  return card;
}

export function languages(t, data) {
  const portions = shares(data.languages);
  const legend = portions.map(p => `${p.name} ${p.pct}%`).join(', ');
  const card = new Card(t, 630, 390, 'Public repositories by language size. ' + (legend || 'No language data.'));
  card.heading('code', 'Languages', 'by bytes', data.sample);
  const s = t.squares;
  const colors = [s[3], s[4], s[2], s[1], t.muted, t.text];
  const cells = portions.flatMap((part, i) => Array(part.pct).fill(colors[i]));
  card.body += series(100, i => square(36 + (i % 10) * 26, 99 + Math.floor(i / 10) * 26, 22,
    cells[i] ?? s[0], 'pop', 110 + 14 * i, 4));
  const pitch = Math.min(49, 252 / portions.length);
  portions.forEach(({ name, pct }, i) => {
    const y = 234 + (i - (portions.length - 1) / 2) * pitch;
    card.body += group(
      square(325, y - 17, 18, colors[i], null, 0, 3) +
      card.text(name, 357, y, 22, { max: 171, animate: false }) +
      card.text(pct + '%', 594, y, 22, { anchor: 'end', animate: false }),
      'rise', 200 + i * 135);
  });
  if (!cells.length) card.body += card.text('No language data', 325, 232, 22, { color: t.muted });
  return card;
}

export function streak(t, data) {
  const { days } = data;
  const { current, longest } = streaks(days);
  const summary = [
    ['Contributions', format(data.total), range(days)],
    ['Current streak', dayCount(current), range(current) || 'As of ' + range(days.slice(-1))],
    ['Longest streak', dayCount(longest), range(longest) || 'No active days']
  ];
  const card = new Card(t, 1280, 350, summary.map(([k, v, d]) => `${k}: ${v} (${d})`).join('. '));
  card.heading('fire', 'Contribution streak', '', data.sample);
  const offset = new Date(days[0].date).getUTCDay();
  const weeks = Math.ceil((days.length + offset) / 7);
  const dx = 770 / weeks, size = dx - 2.5;
  const highlight = new Map(longest.map((d, i) => [d.date, i]));
  let lastLabel = -4;
  const s = t.squares;
  for (const [row, name] of [[1, 'Mon'], [3, 'Wed'], [5, 'Fri']]) {
    card.body += card.text(name, 42, 150 + row * 17, 19, { color: t.muted, ms: 90 + row * 40 });
  }
  days.forEach((day, i) => {
    const col = Math.floor((offset + i) / 7), row = (offset + i) % 7;
    const x = 98 + col * dx, y = 137 + row * 17;
    const labelFirst = i === 0 && Number(day.date.slice(-2)) <= 9;
    if ((labelFirst || day.date.endsWith('-01')) && col - lastLabel >= 3 && col < weeks - 2) {
      card.body += card.text(month(day.date), x, 114, 18, { color: t.muted, ms: 100 + col * 12 });
      lastLabel = col;
    }
    card.body += square(x, y, size, s[day.level], 'pop', 100 + col * 14 + row * 13, 2.6);
  });
  // The heatmap builds first. Overlay the record run in chronological order.
  for (const [i, day] of days.entries()) {
    if (!highlight.has(day.date)) continue;
    const x = 98 + Math.floor((offset + i) / 7) * dx, y = 137 + ((offset + i) % 7) * 17;
    const delay = 1260 + highlight.get(day.date) * Math.min(150, 850 / longest.length);
    card.body += rect(x, y, size, size, t.accent, 2.6,
      ` stroke="${t.text}" stroke-width="1.8" class="flash" style="animation-delay:${Math.round(delay)}ms"`);
  }
  card.body += rect(43, 290, 15, 15, t.accent, 3, ` stroke="${t.text}" stroke-width="1.8"`);
  card.body += card.text('Longest streak', 71, 305, 20, { color: t.muted, ms: 480 });
  card.body += card.text('Less', 630, 305, 20, { color: t.muted, ms: 490 });
  card.body += series(5, i => square(693 + i * 22, 290, 16, s[i], 'pop', 510 + 60 * i, 3));
  card.body += card.text('More', 816, 305, 20, { color: t.muted, ms: 830 });
  card.body += group(rect(898, 40, 2, 270, t.border), 'draw', 180);
  summary.forEach(([label, value, dates], i) => {
    const y = 70 + i * 100;
    card.body += group(
      card.text(label, 935, y, 21, { animate: false }) +
      card.text(value, 1238, y, 24, { color: t.ink, anchor: 'end', max: 118, animate: false }) +
      card.text(dates, 935, y + 33, 19, { color: t.muted, max: 303, animate: false }),
      'rise', i * 270 + 350);
  });
  return card;
}

function dayCount(days) {
  return days.length + (days.length === 1 ? ' day' : ' days');
}
