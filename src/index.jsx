import React from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import './index.css';
import App, { preload } from './App';

const root = document.getElementById('root');
const app = <BrowserRouter><App /></BrowserRouter>;

// A new release removes the old files. If this tab is still on the old one, reload once to catch up.
window.addEventListener('vite:preloadError', (e) => {
  try { if (sessionStorage.getItem('reloaded') === __BUILD__) return; sessionStorage.setItem('reloaded', __BUILD__); } catch { return; }
  e.preventDefault(); window.location.reload();
});

// Built pages arrive as finished HTML. Have this page's code ready first, then bring it to life.
if (root.firstElementChild) preload(window.location.pathname).then(() => hydrateRoot(root, app));
else createRoot(root).render(app);
