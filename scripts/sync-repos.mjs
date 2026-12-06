// Regenerates src/Data/repos.json: every PUBLIC, non-fork repo of dhruv575,
// merged with the curated projects in src/Data/projects.json (some of which
// live in private repos and are only shown by name, link and the description
// already on the site). Run: node scripts/sync-repos.mjs
import fs from 'node:fs';

const USER = 'dhruv575';
const OUT = new URL('../src/Data/repos.json', import.meta.url);
const projects = JSON.parse(fs.readFileSync(new URL('../src/Data/projects.json', import.meta.url), 'utf8'));

const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'droov-sync' };
if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;

const repos = [];
for (let page = 1; ; page++) {
  const res = await fetch(`https://api.github.com/users/${USER}/repos?type=owner&per_page=100&page=${page}`, { headers });
  if (!res.ok) throw new Error(`GitHub ${res.status}: ${await res.text()}`);
  const batch = await res.json();
  repos.push(...batch);
  if (batch.length < 100) break;
}

// Type of each project: markets, products, data (stories / research), play.
const TYPE_RULES = [
  ['data', /mts drop/],
  ['markets', /poly|kalsh|market|indexr|conditional|propheseer|arbit|spread|safechoice|calibration|oracle|parlay|forecast|walnuts|options|uncertainty/],
  ['play', /game|poker|kart|futures|future|drinking|traffic|sim\b|word ?hunt|toxic|prosal|sorting|quiz/],
  ['data', /china|follow|takeover|margin|mitosis|evidence|ufo|drop|grey|smart money|water|877|unmpl|dp\.com|kws|dataset|music|reasons|sentiment|mva|hackathon/],
];
const typeOf = (text) => (TYPE_RULES.find(([, re]) => re.test(text.toLowerCase())) || ['products'])[0];

// Display names and one-line descriptions for repos whose GitHub metadata is thin.
const NICE = {
  takeover: ['Takeover', 'Every Russell 3000 company scored on 13 takeover signals from SEC filings', 'https://takeover.droov.info'],
  future: ['AI Futures', 'A research-based branching story game about the future of AI', 'https://futures.droov.info'],
  'bridge.rip': ['Bridge', 'An open-source workspace for Signal groups on web, desktop and iOS', 'https://bridge.rip'],
  'the-signal': ['The Signal', 'Site for The Signal, a student collective at Penn', 'https://www.thesign.al'],
  followthemoney: ['Follow the $', 'Funding network of the AI catastrophic-risk world, 2022–2026', 'https://follow.droov.info'],
  oWALNUTS: ['oWALNUTS', 'The WALNUTS sampler (JMLR 2026), in Rust'],
  safechoices: ['SafeChoices research', 'How safe are the "safe" bets on prediction markets?'],
  'mitosis-compass': ['Mitosis Compass', 'Methods brief for a genomics hackathon', 'https://mitosis-compass.droov.info'],
  margin: ['Margin', 'An explainer on how margin works'],
  boilerplate: ['Stacks', 'A one-click Cloudflare Workers starter: React, Hono, D1, R2, auth'],
  trafficsim: ['Traffic sim', 'An intersection before and after safety measures'],
  pokerfor2: ['Poker for 2', 'Heads-up poker in the browser'],
  'grc-web': ['Wharton GRC', 'Site for the Wharton GRC'],
};

const items = [];
const seenUrl = new Set();
const norm = (u) => (u || '').replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/[/?#].*$/, '').toLowerCase();

// Curated projects first: they carry the site's own descriptions.
for (const p of projects) {
  const text = `${p.name} ${p.domain || ''} ${p.desc || ''}`;
  items.push({ name: p.name, desc: (p.desc || '').split(/(?<=\.)\s/)[0], type: typeOf(text), url: p.link, created: null, size: null, flagship: true });
  seenUrl.add(norm(p.link));
}

for (const r of repos) {
  if (r.fork || r.private || r.name === USER) continue;
  const nice = NICE[r.name];
  const url = (nice && nice[2]) || r.homepage || r.html_url;
  if (seenUrl.has(norm(url))) {
    const it = items.find((i) => norm(i.url) === norm(url));
    Object.assign(it, { created: r.created_at.slice(0, 10), size: r.size });
    continue;
  }
  const name = nice ? nice[0] : r.name;
  const desc = (nice && nice[1]) || r.description || '';
  items.push({ name, desc, type: typeOf(`${r.name} ${desc}`), url, created: r.created_at.slice(0, 10), size: r.size, flagship: !!nice });
  seenUrl.add(norm(url));
}

// Start dates for curated projects whose repos are private or live elsewhere.
// Anything still without a date shows in the timeline's "undated" stack: add it here.
const SINCE = { '877UNMPLYD': '2026-08-12', 'Uncertainty Labs': '2026-04-07', CONDITIONAL: '2026-01-10', 'The Spread': '2026-02-14', Indexr: '2026-01-04', SafeChoices: '2025-12-25', RushTracker: '2025-01-17' };
for (const it of items) if (!it.created && SINCE[it.name]) it.created = SINCE[it.name];
fs.writeFileSync(OUT, JSON.stringify({ updated: new Date().toISOString().slice(0, 10), items }, null, 1) + '\n');
const count = (t) => items.filter((i) => i.type === t).length;
console.log(`${items.length} items: markets ${count('markets')}, products ${count('products')}, data ${count('data')}, play ${count('play')}`);
