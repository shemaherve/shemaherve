import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

const read = path => readFile(new URL(path, import.meta.url), 'utf8');
const port = Number(process.env.PORT || 4173);

// Use the generated README's own widths, links, alt text and row layout.
async function page() {
  const [html, readme] = await Promise.all([read('preview.html'), read('../README.md')]);
  const section = theme => readme.replace(/<source [^>]*>/g, '')
    .replaceAll('-light.svg"', `-${theme}.svg"`);
  return html.replace('<!--LIGHT-->', () => section('light')).replace('<!--DARK-->', () => section('dark'));
}

createServer(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  try {
    const { pathname, search } = new URL(req.url, 'http://localhost');
    if (pathname === '/' || pathname === '/preview.html') {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      return res.end(await page());
    }
    if (/^\/profile\/cards\/[a-z0-9-]+\.svg$/.test(pathname)) {
      let svg = await read('..' + pathname);
      if (search === '?still') svg = svg.replace('(prefers-reduced-motion:no-preference)', 'not all');
      res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
      return res.end(svg);
    }
  } catch (error) {
    if (error.code !== 'ENOENT') console.error(error);
  }
  res.writeHead(404).end('Not found');
}).listen(port, '127.0.0.1', () => console.log(`Profile preview at http://127.0.0.1:${port}/`));
