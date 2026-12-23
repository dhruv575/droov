import chats from '../Data/chats.json';
import research from '../Data/research.json';
import updates from '../Data/updates.json';
import demos from '../Data/demos.json';

export const SITE = 'https://www.droov.info';
const ME = 'Dhruv Gupta';
export const slug = (s) => String(s).trim().replace(/\s+/g, '-').toLowerCase();
const plain = (s) => String(s || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

/** Every page the site has, with what search engines and link previews should say about it. */
export const PAGES = {
  '/': { title: ME, description: "Dhruv Gupta builds Cosign at a16z and studies AI at Penn. Here are the products, games, models and data stories he's made." },
  '/projects': { title: `Projects | ${ME}`, description: "Products, research, data stories and games by Dhruv Gupta, embedded live so you can use them right on the page." },
  '/updates': { title: `Updates | ${ME}`, description: "Quarterly notes from Dhruv Gupta on what he's building and learning." },
  '/chats': { title: `Writing | ${ME}`, description: 'Essays by Dhruv Gupta, research on prediction markets, and longer notes on old projects.' },
  '/resume': { title: `Resume | ${ME}`, description: 'Resume of Dhruv Gupta: Cosign at a16z, Jane Street, MTS, Polymarket and Morgan Stanley, with AI at the University of Pennsylvania.' },
  '/demos': { title: `Demos | ${ME}`, description: "Short videos of tools Dhruv Gupta has built, running." },
  '/newsletter': { title: `Newsletter | ${ME}`, description: "Get Dhruv Gupta's quarterly updates by email." },
};
const add = (path, title, description, file) => { PAGES[path] = { title: `${plain(title)} | ${ME}`, description: plain(description) || `${plain(title)}, by Dhruv Gupta.`, file }; };
updates.filter((u) => !/draft/i.test(u.description || '')).forEach((u) => add(`/updates/${slug(u.title)}`, `${u.title} update`, u.description));
chats.forEach((c) => add(`/chats/${slug(c.chatTitle || c.title)}`, c.title, c.description, c.file));
research.forEach((r) => add(`/research/${slug(r.chatTitle || r.title)}`, r.title, r.description, r.file));
demos.forEach((d) => add(`/demos/${slug(d.name)}`, `${d.name} demo`, d.description));

export const MISSING = { title: `Page not found | ${ME}`, description: 'There is no page at this address.', missing: true };
export const metaFor = (path) => PAGES[path.length > 1 ? path.replace(/\/$/, '') : path] || MISSING;
