// Writes public/sitemap.xml from the site's data files. Runs before every build.
import fs from 'node:fs';

const SITE = 'https://www.droov.info';
const read = (f) => JSON.parse(fs.readFileSync(new URL(`../src/Data/${f}.json`, import.meta.url), 'utf8'));
const slug = (s) => String(s).trim().replace(/\s+/g, '-').toLowerCase();

// Only pages worth finding: the newsletter form is left out. A date is given only where we really know it.
const day = (d) => { const t = new Date(d); return Number.isNaN(t.getTime()) ? null : [t.getFullYear(), t.getMonth() + 1, t.getDate()].map((n) => String(n).padStart(2, '0')).join('-'); };
const pages = [['/'], ['/projects'], ['/resume'], ['/chats'], ['/updates'], ['/demos']];
read('writing').filter((w) => w.href.startsWith('/')).forEach((w) => pages.push([w.href]));
read('updates').filter((u) => !/draft/i.test(u.description || '')).forEach((u) => pages.push([`/updates/${slug(u.title)}`, day(u.date)]));
read('chats').forEach((c) => pages.push([`/chats/${slug(c.chatTitle || c.title)}`, day(c.date)]));
read('research').forEach((r) => pages.push([`/research/${slug(r.chatTitle || r.title)}`, day(r.date)]));
read('demos').forEach((d) => pages.push([`/demos/${slug(d.name)}`]));

const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${pages.map(([p, date]) => `  <url><loc>${SITE}${p}</loc>${date ? `<lastmod>${date}</lastmod>` : ''}</url>`).join('\n')}
</urlset>
`;
fs.writeFileSync(new URL('../public/sitemap.xml', import.meta.url), xml);
console.log(`sitemap: ${pages.length} urls`);
