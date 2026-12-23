// Turns the build into finished pages: one HTML file per route, its text already inside, styles inlined,
// and everything search engines and link previews read in the first response.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const out = path.resolve(process.argv[2] || 'dist');
const ssr = path.resolve(process.argv[3] || 'dist-ssr');
const { render, PAGES, MISSING, SITE, clip, items } = await import(pathToFileURL(path.join(ssr, 'entry-server.js')));

const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const json = (data) => JSON.stringify(data).replace(/</g, '\\u003c');
const ld = (graph) => `<script type="application/ld+json">${json({ '@context': 'https://schema.org', '@graph': graph })}</script>`;
const robots = (value) => `<meta name="robots" content="${value}" />`;

const ME = { '@id': `${SITE}/#dhruv` };
const PERSON = {
  '@type': 'Person', ...ME, name: 'Dhruv Gupta', url: `${SITE}/`,
  description: PAGES['/'].description,
  worksFor: { '@type': 'Organization', name: 'Andreessen Horowitz (a16z)', url: 'https://a16z.com/' },
  affiliation: { '@type': 'CollegeOrUniversity', name: 'University of Pennsylvania', url: 'https://www.upenn.edu/' },
  sameAs: ['https://cosign.co/dhruv', 'https://x.com/droovg', 'https://www.linkedin.com/in/dhruv-gupta-norcal/', 'https://github.com/dhruv575', 'https://substack.com/@droovg', 'https://www.instagram.com/droovg/'],
};
const crumbs = (trail) => ({ '@type': 'BreadcrumbList', itemListElement: [['Dhruv Gupta', '/'], ...trail].map(([name, to], i) => ({ '@type': 'ListItem', position: i + 1, name, item: SITE + to })) });
const article = (type, { title, description, url, image, date }) => ({ '@type': type, headline: title, description, url, mainEntityOfPage: url, image: image || `${SITE}/og.jpg`, ...(date && { datePublished: date }), author: { ...ME, '@type': 'Person', name: 'Dhruv Gupta', url: `${SITE}/` } });
const PARENT = { chats: ['Writing', '/chats'], research: ['Writing', '/chats'], updates: ['Updates', '/updates'], demos: ['Demos', '/demos'] };

function graph(route, meta) {
  const url = SITE + route;
  if (route === '/') {
    return [{ '@type': 'WebSite', '@id': `${SITE}/#site`, name: 'Dhruv Gupta', alternateName: 'droov', url: `${SITE}/`, publisher: ME },
      { '@type': 'ProfilePage', url: `${SITE}/`, name: meta.title, mainEntity: PERSON }];
  }
  const [section, rest] = route.split('/').filter(Boolean);
  const name = meta.heading || meta.title.split(' | ')[0];
  const nodes = [crumbs(rest ? [PARENT[section], [name, route]] : [[name, route]])];
  if (meta.article) nodes.push(article('BlogPosting', { title: name, description: meta.description, url, image: meta.image && SITE + meta.image, date: meta.date }));
  if (route === '/resume') nodes.push({ '@type': 'ProfilePage', url, name: meta.title, mainEntity: PERSON });
  if (route === '/projects') nodes.push({ '@type': 'CollectionPage', url, name: meta.title, mainEntity: { '@type': 'ItemList', numberOfItems: items.length, itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, item: { '@type': 'CreativeWork', name: it.name, description: it.desc, url: it.url.startsWith('/') ? SITE + it.url : it.url, creator: ME } })) } });
  return nodes;
}

let shell = fs.readFileSync(path.join(out, 'index.html'), 'utf8');
shell = shell.replace(/<link rel="stylesheet"[^>]*href="(\/assets\/[^"]+\.css)"[^>]*>/g, (_, href) => `<style>${fs.readFileSync(path.join(out, href), 'utf8').trim()}</style>`);

async function write(route, meta, file) {
  const url = SITE + route;
  // Long-form pages carry their text with them, so they don't have to fetch it again.
  const text = meta.file && fs.readFileSync(path.join('public', meta.file), 'utf8');
  globalThis.__TEXT__ = text ? { [meta.file]: text } : undefined;
  const body = await render(meta.missing ? '/404' : route);
  const h1s = (body.match(/<h1/g) || []).length;
  if (h1s !== 1) throw new Error(`${route} has ${h1s} h1 headings, expected one`);
  if (meta.description.length > 160) throw new Error(`${route} has a ${meta.description.length}-character description`);
  const head = meta.missing ? robots('noindex')
    : `<link rel="canonical" href="${url}" />${robots(meta.thin ? 'noindex, follow' : 'max-image-preview:large')}${ld(graph(route, meta))}`;
  const html = shell
    .replace(/<title>[^<]*<\/title>/, () => `<title>${esc(meta.title)}</title>`)
    .replace(/(<meta (?:name|property)="(?:description|og:description|twitter:description)" content=")[^"]*/g, (_, a) => a + esc(meta.description))
    .replace(/(<meta (?:name|property)="(?:og:title|twitter:title)" content=")[^"]*/g, (_, a) => a + esc(meta.heading || meta.title))
    .replace(/(<meta property="og:url" content=")[^"]*/, (_, a) => a + url)
    .replace(/(<meta property="og:type" content=")[^"]*/, (_, a) => a + (meta.article ? 'article' : 'website'))
    .replace('</head>', () => `${head}</head>`)
    .replace('<div id="root"></div>', () => `<div id="root">${body}</div>${text ? `<script>window.__TEXT__=${json(globalThis.__TEXT__)}</script>` : ''}`);
  const target = path.join(out, file);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, html);
}

for (const [route, meta] of Object.entries(PAGES)) await write(route, meta, route === '/' ? 'index.html' : `${route.slice(1)}/index.html`);
await write('/404', MISSING, '404.html');

// The essays are pages of their own. Give their heads the same care, from the site's own list.
const essays = JSON.parse(fs.readFileSync('src/Data/writing.json', 'utf8')).filter((w) => w.href.startsWith('/'));
for (const w of essays) {
  const file = path.join(out, w.href, 'index.html');
  const url = SITE + w.href;
  const description = esc(clip(w.description));
  let html = fs.readFileSync(file, 'utf8').replaceAll('https://droov.info/', `${SITE}/`);
  const image = (/<meta[^>]*og:image"[^>]*>/.exec(html)?.[0].match(/content="([^"]+)"/) || [])[1];
  html = html
    .replace(/<title>[^<]*<\/title>/, () => `<title>${esc(w.title)} | Dhruv Gupta</title>`)
    .replace(/<meta[^>]*(?:name|property)="(?:description|og:description)"[^>]*>\s*/g, '')
    .replace('</head>', () => `<meta name="description" content="${description}" /><meta property="og:description" content="${description}" /><meta property="og:site_name" content="Dhruv Gupta" /><meta name="twitter:site" content="@droovg" /><meta name="twitter:creator" content="@droovg" /><link rel="canonical" href="${url}" />${robots('max-image-preview:large')}${ld([crumbs([['Writing', '/chats'], [w.title, w.href]]), article('BlogPosting', { title: w.title, description: w.description, url, image })])}</head>`);
  fs.writeFileSync(file, html);
}

fs.rmSync(ssr, { recursive: true, force: true });
console.log(`prerendered ${Object.keys(PAGES).length + 1} pages and ${essays.length} essays`);
