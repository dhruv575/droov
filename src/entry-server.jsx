import React from 'react';
import { renderToStringAsync } from 'preact-render-to-string';
import { StaticRouter } from 'react-router-dom/server';
import App, { preload } from './App';

export { MISSING, PAGES, SITE } from './lib/meta';

export async function render(path) {
  await preload(path);
  return renderToStringAsync(<StaticRouter location={path}><App /></StaticRouter>);
}
