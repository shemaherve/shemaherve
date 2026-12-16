import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { SaxesParser } from 'saxes';
import sharp from 'sharp';
import { escape } from './svg.mjs';
import { loadData } from './metrics.mjs';

const dir = new URL('cards/', import.meta.url);
const files = (await readdir(dir)).filter(name => name.endsWith('.svg'));
const config = JSON.parse(await readFile(new URL('config.json', import.meta.url)));
const data = await loadData(config.username);
const readme = await readFile(new URL('../README.md', import.meta.url), 'utf8');
const pictures = [...readme.matchAll(/<picture><source media="\(prefers-color-scheme: dark\)" srcset="profile\/cards\/([\w-]+)-dark.svg"><img src="profile\/cards\/\1-light.svg" width="(\d+)%" alt="([^"]+)"><\/picture>/g)];
assert.equal(pictures.length, 16, 'Expected 16 theme pairs with alt text');
assert.deepEqual(files.sort(), pictures.flatMap(([, id]) => [id + '-dark.svg', id + '-light.svg']).sort());
const links = [...config.projects, ...config.links].filter(item => item.url);
assert.equal((readme.match(/<a href=/g) ?? []).length, links.length);
for (const { url } of links) assert(readme.includes(`<a href="${escape(url)}"><picture>`));

for (const [, id, percent, alt] of pictures) {
  const isButton = id.startsWith('link-');
  const isHalf = /^(stats|languages|project-\d+)$/.test(id);
  assert.equal(Number(percent), isButton ? 23 : isHalf ? 49 : 100, id);
  for (const theme of ['light', 'dark']) {
    const file = `${id}-${theme}.svg`;
    const svg = await readFile(new URL(file, dir), 'utf8');
    const xml = new SaxesParser({ xmlns: true });
    xml.on('opentag', tag => {
      assert.equal(tag.uri, 'http://www.w3.org/2000/svg', file);
      assert(['svg', 'title', 'style', 'g', 'rect', 'text', 'path'].includes(tag.local), file);
      for (const attr of Object.values(tag.attributes)) {
        assert(!/^(on|href)/i.test(attr.local), `Unexpected attribute in ${file}`);
        assert(!/NaN|undefined|Infinity/.test(attr.value), `Invalid ${attr.name} in ${file}`);
      }
    });
    xml.write(svg).close();
    assert(svg.includes(`<title>${alt}</title>`), file);
    assert.doesNotMatch(svg, /:hover|@import|url\((?!data:font\/woff2;base64,)/, file);
    assert.match(svg, /@font-face\{font-family:"JetBrains Mono".+data:font\/woff2;base64,d09G/, file);
    assert.match(svg, /@keyframes /, file);
    assert.match(svg, /animation-duration:12s;animation-iteration-count:infinite/, file);
    assert.match(svg, /prefers-reduced-motion:reduce\)\{\*\{animation:none!important\}/, file);
    const usesData = id === 'stats' || id === 'streak' || (id === 'languages' && !config.languages?.length);
    const shouldLabel = Boolean(data.sample) && usesData;
    assert.equal(svg.includes('>Sample data</text>'), shouldLabel, file);
    // A second, independent SVG decoder verifies dimensions and rasterization.
    const { info } = await sharp(Buffer.from(svg)).png().toBuffer({ resolveWithObject: true });
    assert.equal(info.width, isButton ? 300 : isHalf ? 630 : 1280, file);
    if (id === 'header') assert.equal(info.height, 420, file);
  }
}
console.log(`Validated ${files.length} SVGs and ${pictures.length} README pictures. ${links.length} destinations configured.`);
