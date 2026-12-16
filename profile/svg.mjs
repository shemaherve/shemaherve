import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import subsetFont from 'subset-font';
import * as simpleIcons from 'simple-icons';

const require = createRequire(import.meta.url);
const font = await readFile(require.resolve('@fontsource/jetbrains-mono/files/jetbrains-mono-latin-600-normal.woff2'));
const icons = new Map(Object.values(simpleIcons).map(icon => [icon.slug, icon]));
const fonts = new Map();

export const themes = {
  light: {
    mode: 'light',
    card: '#FBF3EC', border: '#EAD3CC', text: '#1E0B0C', muted: '#7A5E5A',
    squares: ['#F1E2DD', '#F7C6BF', '#F08A80', '#E1141A', '#9A0B10'],
    portrait: ['#620810', '#9A0B10', '#C60D15', '#E1141A', '#EE544E', '#F08A80', '#F7C6BF'],
    accent: '#E1141A', ink: '#9A0B10', tile: '#F8EAE3', shine: '#FFAEA0'
  },
  dark: {
    mode: 'dark',
    card: '#140A0B', border: '#2E1A1C', text: '#FBF3EC', muted: '#A98F8B',
    squares: ['#24100F', '#5A0D12', '#9A1218', '#E1141A', '#FF5A5E'],
    portrait: ['#FFABA4', '#FF7873', '#FF5A5E', '#E1141A', '#BB1018', '#9A1218', '#5A0D12'],
    accent: '#FF5A5E', ink: '#FF5A5E', tile: '#1D0E0F', shine: '#FFD0BE'
  }
};

export const escape = value => String(value)
  .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
export const round = n => Math.round(n * 100) / 100;
export const series = (n, draw) => Array.from({ length: n }, (_, i) => draw(i)).join('');
export const group = (body, effect, ms = 0) => `<g${motion(effect, ms)}>${body}</g>`;
export const rect = (x, y, w, h, color, r = 0, attrs = '') =>
  `<rect x="${round(x)}" y="${round(y)}" width="${round(w)}" height="${round(h)}" rx="${r}" fill="${color}"${attrs}/>`;
export const square = (x, y, size, color, effect, ms, r = 2) =>
  rect(x, y, size, size, color, r, motion(effect, ms));

function motion(effect, ms = 0) {
  return effect ? ` class="${effect}" style="animation-delay:${Math.round(ms)}ms"` : '';
}

// All visible art has its final geometry and color in the markup. Animation is opt-in.
const effects = {
  pop: ['scale(.12)', 'scale(1.13)', 'scale(.4)'],
  rise: ['translateY(9px)', 'translateY(-1px)', 'translateY(-6px)'],
  flip: ['scaleX(.04) skewY(15deg)', 'scaleX(1.05)', 'scaleX(.02)'],
  drop: ['translateY(-50px)', 'translateY(2px)', 'translateY(15px)'],
  draw: ['scaleY(0)', 'scaleY(1)', 'scaleY(0)']
};
function stylesheet(body, t) {
  const keyframes = Object.entries(effects).filter(([k]) => body.includes(`class="${k}"`))
    .map(([k, [start, overshoot, end]]) => `.${k}{animation-name:${k}}
@keyframes ${k}{0%{opacity:0;transform:${start}}2%{opacity:1;transform:${overshoot}}3%,82%{opacity:1;transform:none}85%,100%{opacity:0;transform:${end}}}`).join('\n');
  return `text{font-family:"JetBrains Mono",monospace;font-weight:600;font-variant-ligatures:none}
@media (prefers-reduced-motion:no-preference){
[class]{transform-origin:center;transform-box:fill-box;animation-duration:12s;animation-iteration-count:infinite;animation-fill-mode:both;animation-timing-function:ease-in-out}
${keyframes}
${body.includes('class="draw"') ? '.draw{transform-origin:top center}' : ''}
${body.includes('class="beam"') ? `.beam{animation-name:beam}
@keyframes beam{0%{opacity:0;transform:scale(.2)}2%{opacity:1;transform:scale(1.1)}3%,7%,13%,82%{opacity:1;transform:none;fill:var(--base)}10%{fill:${t.shine}}85%,100%{opacity:0;transform:scale(.2)}}
.noise{animation-name:noise}
@keyframes noise{0%{opacity:0;transform:scale(.25)}3%,7%{opacity:1;transform:none}14%,100%{opacity:0}}` : ''}
${body.includes('class="flash"') ? `.flash{animation-name:flash}
@keyframes flash{0%,86%,100%{opacity:0}1%{opacity:1;transform:scale(1.26)}3%,83%{opacity:1;transform:none}}` : ''}
}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}`;
}

// 7x7 pixel glyphs keep section headings consistent with the contribution cells.
const marks = {
  branch: [99, 99, 34, 60, 32, 96, 96],
  stack: [119, 119, 119, 0, 119, 119, 119],
  stats: [3, 3, 27, 27, 123, 123, 123],
  code: [8, 42, 74, 73, 74, 42, 8],
  folder: [112, 127, 65, 65, 65, 65, 127],
  repo: [62, 34, 42, 34, 62, 32, 62],
  pin: [28, 62, 99, 99, 62, 28, 8],
  arrow: [31, 3, 5, 9, 17, 32, 64],
  prompt: [64, 32, 16, 8, 16, 32, 79],
  check: [0, 1, 2, 68, 40, 16, 0],
  fire: [8, 12, 30, 95, 127, 119, 54]
};
export function mark(name, x, y, size, color, ms = 0) {
  const step = size / 7;
  const body = marks[name].map((row, j) => series(7, i => row & (64 >> i)
    ? rect(x + step * i, y + step * j, step + .12, step + .12, color, .5) : '')).join('');
  return group(body, 'pop', ms);
}

// Adjust low-contrast brand colors against the backgrounds in each theme.
const brandVariants = {
  light: {
    react: '#087EA4', go: '#008DAF', tailwindcss: '#078CAB', nodedotjs: '#388438',
    openjdk: '#D66B09', githubactions: '#1468CB', php: '#6569A1'
  },
  dark: {
    nextdotjs: '#FFFFFF', express: '#E3E8EF', nodedotjs: '#82CC63',
    php: '#A7A9E2', typescript: '#579BEE', openjdk: '#FFA13D', python: '#5CA8E0',
    mysql: '#71BBE5', css: '#B589F6', githubactions: '#589DFF', tailwindcss: '#26C5DF'
  }
};

export function brandColor(t, slug) {
  const icon = icons.get(slug);
  return brandVariants[t.mode][slug] ?? (icon ? '#' + icon.hex : t.text);
}

export function logo(slug, x, y, size, color) {
  const path = icons.get(slug)?.path;
  const fallback = slug === 'linkedin'
    ? '<rect x="2" y="2" width="20" height="20" rx="2"/><path d="M7 10v7M7 6v1m4 10v-7m0 3a3 3 0 016 0v4"/>'
    : '<path d="M8 5L1 12l7 7M16 5l7 7-7 7M14 3l-4 18"/>';
  const shape = path ? `<path fill="${color}" d="${path}"/>`
    : `<g fill="none" stroke="${color}" stroke-width="2.2" stroke-linecap="square">${fallback}</g>`;
  return `<g transform="translate(${round(x)} ${round(y)}) scale(${size / 24})">${shape}</g>`;
}

export class Card {
  constructor(theme, width, height, alt) {
    this.t = theme;
    this.width = width;
    this.height = height;
    this.alt = alt;
    this.chars = new Set();
    this.body = '';
  }

  text(value, x, y, size, { color = this.t.text, anchor = 'start', max = Infinity, ms = 0, animate = true } = {}) {
    const chars = [...String(value)];
    chars.forEach(c => this.chars.add(c));
    size = Math.min(size, max / (.60 * chars.length));
    return `<text x="${round(x)}" y="${round(y)}" font-size="${round(size)}" text-anchor="${anchor}" fill="${color}"${animate ? motion('rise', ms) : ''}>${escape(value)}</text>`;
  }

  heading(icon, title, right = '', sample = false) {
    const { t, width } = this;
    const x = width === 630 ? 34 : 42;
    this.body += mark(icon, x, 34, 32, t.accent);
    this.body += this.text(title, x + 51, 61, 31, { ms: 70 });
    if (sample) {
      this.alt += ' (Sample data)';
      right = 'Sample data';
    }
    if (right) this.body += this.text(right, width - x, 59, 21,
      { color: sample ? t.ink : t.muted, anchor: 'end', max: width / 2 - x, ms: 140 });
  }

  async svg() {
    const { width: w, height: h, t, body } = this;
    const letters = [...this.chars].sort().join('');
    if (!fonts.has(letters)) {
      const subset = await subsetFont(font, letters, { targetFormat: 'woff2' });
      fonts.set(letters, subset.toString('base64'));
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img">
<title>${escape(this.alt)}</title>
<style>
@font-face{font-family:"JetBrains Mono";font-weight:600;src:url(data:font/woff2;base64,${fonts.get(letters)}) format("woff2")}
${stylesheet(body, t)}
</style>
${rect(1, 1, w - 2, h - 2, t.card, w < 400 ? 16 : 23, ` stroke="${t.border}" stroke-width="2"`)}
${body}
</svg>\n`;
  }
}
