import { createHash } from 'node:crypto';
import { Card, brandColor, group, logo, mark, rect, series, square } from './svg.mjs';

export function about(t, { about: entries }) {
  const card = new Card(t, 1280, 338, 'About me. ' + entries.map(e => e.date + ' — ' + e.message).join('. '));
  card.heading('branch', 'About me', 'git log --graph');
  card.body += rect(42, 88, 1196, 2, t.border);
  entries.forEach(({ message, date }, i) => {
    const ms = 200 + i * 300, y = 126 + i * 55;
    const hash = createHash('sha1').update(message).digest('hex').slice(0, 7);
    if (i) card.body += group(rect(58, y - 48, 3, 42, t.squares[2]), 'draw', ms - 210);
    card.body += group(square(50, y - 9, 19, i ? t.squares[2] : t.accent, null, 0, 4) +
      (i ? square(54, y - 5, 11, t.card) : ''), 'pop', ms);
    const x = i ? 224 : 438;
    card.body += group(
      card.text(hash, 93, y + 8, 23, { color: t.ink, animate: false }) +
      (i ? '' : rect(221, y - 20, 199, 40, t.squares[0], 7) +
        card.text('(HEAD -> main)', 320, y + 7, 21, { color: t.ink, anchor: 'middle', animate: false })) +
      card.text(message, x, y + 8, 23, { max: 1068 - x, animate: false }) +
      card.text(date, 1238, y + 8, 21, { max: 153, anchor: 'end', color: t.muted, animate: false }),
      'rise', ms + 60);
  });
  return card;
}

export function stack(t, { stack: tools }) {
  const rows = Math.ceil(tools.length / 8);
  const names = tools.map(tool => tool.with ? tool.name + ' with ' + tool.with.name : tool.name);
  const palette = t.mode === 'dark'
    ? { card: '#10141C', border: '#273140', text: '#F5F8FC', tile: '#161D28' }
    : { card: '#F9FBFE', border: '#DCE4EF', text: '#192339', tile: '#FFFFFF' };
  const card = new Card({ ...t, ...palette, accent: brandColor(t, 'typescript') },
    1280, 130 + rows * 151, 'Tech stack — ' + names.join(', '));
  card.heading('stack', 'Tech stack');
  const strip = ['go', 'typescript', 'php', 'nodedotjs', 'javascript'];
  card.body += series(5, i => square(1124 + 24 * i, 42, 18, brandColor(t, strip[i]), 'pop', 140 + i * 50, 4));
  tools.forEach(({ name, icon, with: partner }, i) => {
    const x = 42 + i % 8 * 151, y = 98 + Math.floor(i / 8) * 151;
    const color = brandColor(t, icon);
    let tile = rect(x, y, 137, 137, palette.tile, 15) +
      rect(x, y, 137, 137, color, 15, ` fill-opacity=".055" stroke="${color}" stroke-opacity=".32" stroke-width="1.5"`);
    const label = { anchor: 'middle', animate: false, max: 122 };
    if (partner) {
      tile += logo(icon, x + 15, y + 20, 49, color) +
        logo(partner.icon, x + 76, y + 22, 45, brandColor(t, partner.icon)) +
        card.text(name, x + 68.5, y + 93, 19, label) +
        card.text('+ ' + partner.name, x + 68.5, y + 117, 17, label);
    } else {
      if (icon === 'javascript') tile += rect(x + 41.5, y + 22, 54, 54, '#242424');
      tile += logo(icon, x + 41.5, y + 22, 54, color) +
        card.text(name, x + 68.5, y + 112, 20, label);
    }
    card.body += group(tile, 'flip', i * 82 + 100);
  });
  return card;
}

export function projectsHeading(t) {
  const card = new Card(t, 1280, 99, 'Selected projects');
  card.heading('folder', 'Selected projects');
  card.body += series(5, i => square(1124 + 24 * i, 42, 18, t.squares[i], 'pop', 120 + i * 130, 4));
  return card;
}

function wrap(text, max) {
  const lines = [''];
  for (const word of text.trim().split(/\s+/)) {
    const last = lines.at(-1);
    if (last && last.length + word.length + 1 > max) lines.push(word);
    else lines[lines.length - 1] = (last + ' ' + word).trim();
  }
  return lines;
}

export function project(t, { name, description, language, tags }, n) {
  const card = new Card(t, 630, 256, `${name} — ${description} ${language}. ${tags.join(', ')}.`);
  card.body += mark('repo', 30, 33, 32, t.accent);
  card.body += card.text(name, 78, 59, 28, { ms: 120, max: 470 });
  card.body += mark('arrow', 568, 35, 24, t.muted, 290);
  let columns = 41;
  while (wrap(description, columns).length > 3) columns += 2;
  const lines = wrap(description, columns);
  lines.forEach((line, i) => {
    card.body += card.text(line, 34, 107 + i * 30, Math.min(22.5, 930 / columns),
      { color: t.muted, ms: 230 + i * 120, max: 562 });
  });
  const color = t.squares[[3, 4, 2, 3][n]];
  card.body += square(35, 203, 16, color, 'pop', 560, 4);
  card.body += card.text(language, 62, 219, 21, { ms: 620, max: 156 });
  const chars = tags.reduce((sum, tag) => sum + tag.length, 0);
  const size = Math.min(19, (370 - 34 * tags.length) / (.6 * chars));
  let end = 596;
  tags.toReversed().forEach((tag, i) => {
    const width = size * .6 * tag.length + 24;
    card.body += group(rect(end - width, 193, width, 36, t.squares[0], 7) +
      card.text(tag, end - width / 2, 211 + size * .35, size,
        { color: t.ink, anchor: 'middle', animate: false }), 'pop', 840 - i * 100);
    end -= width + 10;
  });
  return card;
}

export function button(t, { name, icon, url }, index) {
  const card = new Card(t, 300, 98, url ? name : name + ' (link pending)');
  const ms = 100 + index * 135;
  const length = 53 + name.length * 15;
  const start = (300 - length) / 2;
  card.body += group(logo(icon, start, url ? 31 : 20, 36, url ? t.ink : t.muted), 'flip', ms);
  card.body += card.text(name, start + 53, url ? 58 : 47, 25, { ms: ms + 130, color: url ? t.text : t.muted });
  if (!url) card.body += card.text('Link pending', 150, 78, 17, { color: t.muted, anchor: 'middle', ms: ms + 200 });
  return card;
}

export function footer(t) {
  const card = new Card(t, 1280, 108, 'git push origin main — Everything up-to-date');
  card.body += mark('prompt', 43, 40, 28, t.accent);
  card.body += card.text('git push origin main', 90, 63, 24, { ms: 90 });
  card.body += series(20, i => square(423 + 22 * i, 45, 17, t.squares[1 + Math.floor(i / 5)], 'pop', 220 + i * 66, 3));
  card.body += mark('check', 898, 38, 30, t.accent, 1560);
  card.body += card.text('Everything up-to-date', 1238, 63, 23, { color: t.ink, anchor: 'end', ms: 1610 });
  return card;
}
