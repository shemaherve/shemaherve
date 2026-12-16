import sharp from 'sharp';
import { fileURLToPath } from 'node:url';
import { Card, escape, group, logo, mark, rect, series, square } from './svg.mjs';

// Each row is a five-bit mask, most significant pixel first.
const glyphs = {
  A:[14,17,17,31,17,17,17], B:[30,17,17,30,17,17,30], C:[15,16,16,16,16,16,15],
  D:[30,17,17,17,17,17,30], E:[31,16,16,30,16,16,31], F:[31,16,16,30,16,16,16],
  G:[15,16,16,23,17,17,15], H:[17,17,17,31,17,17,17], I:[31,4,4,4,4,4,31],
  J:[7,2,2,2,2,18,12], K:[17,18,20,24,20,18,17], L:[16,16,16,16,16,16,31],
  M:[17,27,21,21,17,17,17], N:[17,25,21,21,19,17,17], O:[14,17,17,17,17,17,14],
  P:[30,17,17,30,16,16,16], Q:[14,17,17,17,21,18,13], R:[30,17,17,30,20,18,17],
  S:[15,16,16,14,1,1,30], T:[31,4,4,4,4,4,4], U:[17,17,17,17,17,17,14],
  V:[17,17,17,17,17,10,4], W:[17,17,17,21,21,21,10], X:[17,17,10,4,10,17,17],
  Y:[17,17,10,4,4,4,4], Z:[31,1,2,4,8,16,31], ' ':[0,0,0,0,0,0,0],
  0:[14,17,19,21,25,17,14], 1:[4,12,4,4,4,4,14], 2:[14,17,1,2,4,8,31],
  3:[30,1,1,14,1,1,30], 4:[2,6,10,18,31,2,2], 5:[31,16,16,30,1,1,30],
  6:[14,16,16,30,17,17,14], 7:[31,1,2,4,8,8,8], 8:[14,17,17,14,17,17,14],
  9:[14,17,17,15,1,1,14]
};

export async function portrait({ src, crop, outline }) {
  let image = sharp(fileURLToPath(new URL(src, import.meta.url))).autoOrient();
  if (crop) image = image.extract(crop);
  if (outline) {
    const mask = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${crop.width}" height="${crop.height}"><path d="${escape(outline)}"/></svg>`);
    image = sharp(await image.composite([{ input: mask, blend: 'dest-in' }]).png().toBuffer());
  }
  const pixels = await image.resize(40, 40, { fit: 'cover', position: 'attention' })
    .sharpen({ sigma: .9, m1: 1, m2: 2 }).toColourspace('srgb').ensureAlpha().raw().toBuffer();
  return Array.from({ length: 1600 }, (_, i) => {
    const [r, g, b, a] = pixels.subarray(i * 4, i * 4 + 4);
    if (a < 128) return -1;
    const luma = (.299 * r + .587 * g + .114 * b) / 255;
    // Preserve the eyes and glasses in a backlit photograph.
    return Math.min(6, Math.floor(7 * luma ** .69));
  });
}

export function header(t, config, pixels) {
  const { name, username, role, fullName, location } = config;
  const letters = [...name.normalize('NFD').replace(/\p{Mark}/gu, '').toUpperCase()];
  if (!letters.length || letters.length > 8 || letters.some(c => !glyphs[c])) {
    throw Error('Use one to eight letters A–Z, spaces or digits for the pixel name.');
  }
  const card = new Card(t, 1280, 420, `${fullName} (@${username}) — ${role} in ${location}`);
  const { squares: s } = t;
  const pitch = 8.6;
  card.body += series(1600, i => {
    const x = i % 40, y = Math.floor(i / 40);
    const color = pixels[i] < 0 ? s[0] : t.portrait[pixels[i]];
    return square(39 + x * pitch, 39 + y * pitch, 7.4, color, 'pop', x * 15 + y * 12, 1.7);
  });
  const left = 432, width = 806;
  card.body += group(logo('github', left, 43, 32, t.ink), 'pop', 80);
  card.body += card.text('@' + username, left + 47, 68, 25, { color: t.muted, max: 596, ms: 115 });
  card.body += series(5, i => square(1122 + i * 24, 50, 18, s[i], 'pop', 180 + i * 70, 4));

  const columns = Math.max(33, letters.length * 6 - 1);
  const step = width / columns;
  const size = step * .85;
  const top = 188 - (step * 6 + size) / 2;
  // Fixed seed keeps a random-looking background byte-stable across builds.
  let seed = 1541;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  let base = '', noise = '', word = '';
  for (let x = 0; x < columns; x++) {
    for (let y = 0; y < 7; y++) {
      const dx = left + x * step, dy = top + y * step;
      const on = glyphs[letters[Math.floor(x / 6)]]?.[y] & (16 >> (x % 6));
      const start = x * 10 + y * 12;
      const bg = x >= letters.length * 6 && random() > .65 ? s[1] : s[0];
      base += square(dx, dy, size, bg, 'pop', start, 4);
      if (random() > .43) {
        noise += rect(dx, dy, size, size, s[1 + Math.floor(4 * random())], 4,
          ` class="noise" opacity="0" style="animation-delay:${start}ms"`);
      }
      if (on) {
        const color = random() < .19 ? s[4] : s[3];
        word += rect(dx, dy, size, size, color, 4,
          ` class="beam" style="--base:${color};animation-delay:${Math.round(430 + x * 1030 / columns + y * 9)}ms"`);
      }
    }
  }
  card.body += base + noise + word;
  card.body += card.text(role, left, 323, 30, { max: width, ms: 820 });
  card.body += mark('pin', left, 351, 25, t.accent, 990);
  card.body += card.text(location, left + 39, 372, 24, { color: t.muted, ms: 1050, max: width - 39 });
  return card;
}
