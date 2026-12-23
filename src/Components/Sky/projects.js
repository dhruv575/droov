import repos from '../../Data/repos.json';

// Only finished things get a star. Old backends and experiments stay on GitHub.
export const items = repos.items.filter((it) => it.flagship);
export const TYPES = ['products', 'data', 'markets', 'play'];
export const TYPE_NAME = { markets: 'Markets', products: 'Products', data: 'Data stories', play: 'Games' };
export const slug = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
