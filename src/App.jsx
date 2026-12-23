import React, { Suspense, lazy, useEffect, useState } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import IndexHome from './Pages/IndexHome';
import NotFoundPage from './Pages/NotFoundPage';
import { SITE, metaFor } from './lib/meta';

/** A page in its own file. Once preloaded it renders straight away, so nothing flashes on load or on click. */
function page(load) {
  let Loaded = null;
  const Later = lazy(load);
  const Page = (props) => (Loaded ? <Loaded {...props} /> : <Later {...props} />);
  Page.preload = () => load().then((m) => { Loaded = m.default; });
  return Page;
}
const Chat = page(() => import('./Pages/ChatPage'));
const Chats = page(() => import('./Pages/ChatsPage'));
const Newsletter = page(() => import('./Pages/NewsletterPage'));
const Resume = page(() => import('./Pages/ResumePage'));
const Projects = page(() => import('./Pages/ProjectsPage'));
const Demos = page(() => import('./Pages/DemosPage'));
const Demo = page(() => import('./Pages/DemoPage'));
const Updates = page(() => import('./Pages/UpdatesPage'));
const Update = page(() => import('./Pages/UpdatePage'));

/** Fetch the code for a path before it's needed. */
export function preload(path) {
  const [section, rest] = path.split('/').filter(Boolean);
  const target = { chats: rest ? Chat : Chats, research: Chat, newsletter: Newsletter, resume: Resume, projects: Projects, demos: rest ? Demo : Demos, updates: rest ? Update : Updates }[section];
  return target ? target.preload().catch(() => {}) : Promise.resolve();
}

/** Keeps the tab title, canonical and robots tag right as you move around. The server already set them for the first page. */
function RouteMeta() {
  const { pathname } = useLocation();
  useEffect(() => {
    const meta = metaFor(pathname);
    document.title = meta.title;
    const tag = (selector, make) => document.head.querySelector(selector) || document.head.appendChild(make());
    const canonical = document.head.querySelector('link[rel="canonical"]');
    if (meta.missing) {
      canonical?.remove();
      tag('meta[name="robots"]', () => Object.assign(document.createElement('meta'), { name: 'robots', content: 'noindex' }));
    } else {
      tag('link[rel="canonical"]', () => Object.assign(document.createElement('link'), { rel: 'canonical' })).href = SITE + pathname;
      document.head.querySelector('meta[name="robots"]')?.remove();
      tag('meta[name="description"]', () => Object.assign(document.createElement('meta'), { name: 'description' })).content = meta.description;
    }
  }, [pathname]);
  return null;
}

/** The sky and the bear arrive after the page is readable. */
function Night() {
  const [Scene, setScene] = useState(null);
  useEffect(() => {
    const load = () => import('./Components/Sky/Scene').then((m) => setScene(() => m.default)).catch(() => {});
    const idle = window.requestIdleCallback || ((f) => setTimeout(f, 60));
    const cancel = window.cancelIdleCallback || clearTimeout;
    const id = idle(load, { timeout: 1200 });
    return () => cancel(id);
  }, []);
  return Scene && <Scene />;
}

export default function App() {
  return (
    <>
      <Night />
      <RouteMeta />
      <Suspense fallback={null}>
        <Routes>
          <Route path="/" element={<IndexHome />} />
          <Route path="/v2" element={<Navigate to="/" replace />} />
          <Route path="/old" element={<Navigate to="/" replace />} />
          <Route path="/resume" element={<Resume />} />
          <Route path="/projects" element={<Projects />} />
          <Route path="/demos" element={<Demos />} />
          <Route path="/demos/:title" element={<Demo />} />
          <Route path="/updates" element={<Updates />} />
          <Route path="/updates/:title" element={<Update />} />
          <Route path="/chats/:title" element={<Chat />} />
          <Route path="/chats" element={<Chats />} />
          <Route path="/research/:title" element={<Chat />} />
          <Route path="/research" element={<Navigate to="/chats" replace />} />
          <Route path="/newsletter" element={<Newsletter />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
    </>
  );
}
