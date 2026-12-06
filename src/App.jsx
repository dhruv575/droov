import React, { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter as Router, Route, Routes, Navigate, useLocation } from 'react-router-dom';
import IndexHome from './Pages/IndexHome';

// Everything but the homepage loads on demand, so the first page stays small.
const Home = lazy(() => import('./Pages/Home'));
const ChatPage = lazy(() => import('./Pages/ChatPage'));
const ChatsPage = lazy(() => import('./Pages/ChatsPage'));
const NewsletterPage = lazy(() => import('./Pages/NewsletterPage'));
const NewHome = lazy(() => import('./Pages/NewHome'));
const ResumePage = lazy(() => import('./Pages/ResumePage'));
const NotFoundPage = lazy(() => import('./Pages/NotFoundPage'));
const ProjectsPage = lazy(() => import('./Pages/ProjectsPage'));
const DemosPage = lazy(() => import('./Pages/DemosPage'));
const DemoPage = lazy(() => import('./Pages/DemoPage'));
const UpdatesPage = lazy(() => import('./Pages/UpdatesPage'));
const UpdatePage = lazy(() => import('./Pages/UpdatePage'));

const SITE = 'https://www.droov.info';
const SECTION = { projects: 'Projects', updates: 'Updates', chats: 'Writing', research: 'Research', resume: 'Resume', demos: 'Demos', newsletter: 'Newsletter' };
const titleCase = (s) => decodeURIComponent(s).replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

/** Per-route <title>, canonical URL, and noindex for the old homepages. */
function RouteMeta() {
  const { pathname } = useLocation();
  useEffect(() => {
    const [section, item] = pathname.split('/').filter(Boolean);
    const parts = [item && titleCase(item), SECTION[section]].filter(Boolean);
    document.title = parts.length ? `${parts.join(' · ')} · Dhruv Gupta` : 'Dhruv Gupta';

    const head = document.head;
    let canonical = head.querySelector('link[rel="canonical"]');
    if (!canonical) { canonical = document.createElement('link'); canonical.rel = 'canonical'; head.appendChild(canonical); }
    canonical.href = SITE + (pathname === '/' ? '/' : pathname.replace(/\/$/, ''));

    let robots = head.querySelector('meta[name="robots"]');
    const hide = section === 'old' || section === 'v2' || (section && !SECTION[section]);
    if (hide && !robots) { robots = document.createElement('meta'); robots.name = 'robots'; robots.content = 'noindex'; head.appendChild(robots); }
    if (!hide && robots) robots.remove();
  }, [pathname]);
  return null;
}

function AppContent() {
  return (
    <Suspense fallback={null}>
    <RouteMeta />
    <Routes>
      <Route path="/" element={<IndexHome />} />
      <Route path="/v2" element={<NewHome />} />
      <Route path="/old" element={<Home />} />
      <Route path="/resume" element={<ResumePage />} />
      <Route path="/projects" element={<ProjectsPage />} />
      <Route path="/demos" element={<DemosPage />} />
      <Route path="/demos/:title" element={<DemoPage />} />
      <Route path="/updates" element={<UpdatesPage />} />
      <Route path="/updates/:title" element={<UpdatePage />} />
      <Route path="/chats/:title" element={<ChatPage />} />
      <Route path="/chats" element={<ChatsPage />} />
      <Route path="/research/:title" element={<ChatPage />} />
      <Route path="/research" element={<Navigate to="/chats" replace />} />
      <Route path="/newsletter" element={<NewsletterPage />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
    </Suspense>
  );
}

function App() {
  return (
    <Router>
      <AppContent />
    </Router>
  );
}

export default App;
