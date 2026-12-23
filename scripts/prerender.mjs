// Turns the build into finished pages: one HTML file per route, its text already inside, styles inlined.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const out = path.resolve(process.argv[2] || 'dist');
const ssr = path.resolve(process.argv[3] || 'dist-ssr');
const { render, PAGES, MISSING, SITE } = await import(pathToFileURL(path.join(ssr, 'entry-server.js')));

const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
let shell = fs.readFileSync(path.join(out, 'index.html'), 'utf8');
shell = shell.replace(/<link rel="stylesheet"[^>]*href="(\/assets\/[^"]+\.css)"[^>]*>/g, (_, href) => `<style>${fs.readFileSync(path.join(out, href), 'utf8').trim()}</style>`);

async function write(route, meta, file) {
  const url = SITE + route;
  const crumbs = route.split('/').filter(Boolean);
  // Long-form pages carry their text with them, so they don't have to fetch it again.
  const text = meta.file && fs.readFileSync(path.join('public', meta.file), 'utf8');
  globalThis.__TEXT__ = text ? { [meta.file]: text } : undefined;
  const body = await render(meta.missing ? '/404' : route);
  let html = shell
    .replace(/<title>[^<]*<\/title>/, () => `<title>${esc(meta.title)}</title>`)
    .replace(/(<meta (?:name|property)="(?:description|og:description|twitter:description)" content=")[^"]*/g, (_, a) => a + esc(meta.description))
    .replace(/(<meta (?:name|property)="(?:og:title|twitter:title)" content=")[^"]*/g, (_, a) => a + esc(meta.title))
    .replace(/(<meta property="og:url" content=")[^"]*/, (_, a) => a + url)
    .replace('</head>', () => (meta.missing ? '<meta name="robots" content="noindex" />' : `<link rel="canonical" href="${url}" />`)
      + (crumbs.length > 1 ? `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Dhruv Gupta', item: `${SITE}/` }, { '@type': 'ListItem', position: 2, name: meta.title.split(' | ')[0], item: url }] }).replace(/</g, '\\u003c')}</script>` : '')
      + '</head>')
    .replace('<div id="root"></div>', () => `<div id="root">${body}</div>${text ? `<script>window.__TEXT__=${JSON.stringify(globalThis.__TEXT__).replace(/</g, '\\u003c')}</script>` : ''}`);
  if (!/<h1/.test(body)) throw new Error(`${route} rendered without a heading`);
  const target = path.join(out, file);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, html);
}

for (const [route, meta] of Object.entries(PAGES)) await write(route, meta, route === '/' ? 'index.html' : `${route.slice(1)}/index.html`);
await write('/404', MISSING, '404.html');
fs.rmSync(ssr, { recursive: true, force: true });
console.log(`prerendered ${Object.keys(PAGES).length + 1} pages`);
