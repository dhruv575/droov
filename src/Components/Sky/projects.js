import showcase from '../../Data/showcase.json';

// Hand-ordered, strongest first. Only finished things are here; the rest stays on GitHub.
export const GROUPS = showcase.groups;
export const items = GROUPS.flatMap((g) => g.items.map((it) => ({ ...it, type: g.key })));
export const TYPES = GROUPS.map((g) => g.key);
export const TYPE_NAME = Object.fromEntries(GROUPS.map((g) => [g.key, g.title]));
export const BEST = showcase.best.map((name) => items.findIndex((it) => it.name === name));
export const slug = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
