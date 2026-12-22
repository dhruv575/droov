// Writes public/sitemap.xml from the site's data files. Runs before every build.
import fs from 'node:fs';

const SITE = 'https://www.droov.info';
const read = (f) => JSON.parse(fs.readFileSync(new URL(`../src/Data/${f}.json`, import.meta.url), 'utf8'));
const slug = (s) => String(s).trim().replace(/\s+/g, '-').toLowerCase();

const paths = ['/', '/projects', '/updates', '/chats', '/resume', '/demos', '/newsletter'];
read('updates')
  .filter((u) => !/draft/i.test(u.description || ''))
  .forEach((u) => paths.push(`/updates/${slug(u.title)}`));
read('chats').forEach((c) => paths.push(`/chats/${slug(c.chatTitle || c.title)}`));
read('research').forEach((r) => paths.push(`/research/${slug(r.chatTitle || r.title)}`));
read('writing').filter((w) => w.href.startsWith('/')).forEach((w) => paths.push(w.href));
read('demos').forEach((d) => paths.push(`/demos/${slug(d.name)}`));

const today = new Date().toISOString().slice(0, 10);
const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${paths.map((p) => `  <url><loc>${SITE}${p}</loc><lastmod>${today}</lastmod></url>`).join('\n')}
</urlset>
`;
fs.writeFileSync(new URL('../public/sitemap.xml', import.meta.url), xml);
console.log(`sitemap: ${paths.length} urls`);
