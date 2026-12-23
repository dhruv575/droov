import React from 'react';
import { renderToStringAsync } from 'preact-render-to-string';
import { StaticRouter } from 'react-router-dom/server';
import App, { preload } from './App';

export { MISSING, PAGES, SITE, clip } from './lib/meta';
export { items } from './Components/Sky/projects';

export async function render(path) {
  await preload(path);
  return renderToStringAsync(<StaticRouter location={path}><App /></StaticRouter>);
}
