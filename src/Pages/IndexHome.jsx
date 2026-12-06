import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Morph, { TYPES, TYPE_NAME, TYPE_COLOR, VIEWS } from '../Components/Home/Morph';
import { aiSearch } from '../lib/aiSearch';
import reposData from '../Data/repos.json';
import updatesData from '../Data/updates.json';
import './IndexHome.css';

const items = reposData.items;
const SYN = {
  prediction: 'markets', market: 'markets', markets: 'markets', polymarket: 'markets', forecast: 'markets', forecasting: 'markets', trading: 'markets',
  game: 'play', games: 'play', play: 'play', fun: 'play',
  data: 'data', story: 'data', stories: 'data', journalism: 'data', drops: 'data', research: 'data',
  product: 'products', products: 'products', app: 'products', apps: 'products', tool: 'products', tools: 'products',
};
const norm = (u) => (u || '').replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/[?#].*$/, '').replace(/\/$/, '').toLowerCase();

function keywordLit(q) {
  const words = q.toLowerCase().split(/\W+/).filter((w) => w.length > 2);
  if (!words.length) return null;
  const types = new Set(words.map((w) => SYN[w]).filter(Boolean));
  const content = words.filter((w) => !SYN[w]);
  return items.map((it) => {
    const text = `${it.name} ${it.desc}`.toLowerCase();
    return types.has(it.type) || content.some((w) => text.includes(w));
  });
}

const LOG = updatesData
  .filter((u) => !/draft/i.test(u.description || ''))
  .map((u) => ({ date: u.date, text: u.title, href: `/updates/${u.title.replace(/\s+/g, '-').toLowerCase()}` }));

export default function IndexHome() {
  const [view, setView] = useState(0);
  const [q, setQ] = useState('');
  const [ai, setAi] = useState({ status: 'idle', answer: '', urls: null });
  const abort = useRef(null);
  const navigate = useNavigate();

  const lit = useMemo(() => {
    if (ai.status === 'done' && ai.urls && ai.urls.size) {
      const hits = items.map((it) => ai.urls.has(norm(it.url)));
      if (hits.some(Boolean)) return hits;
    }
    return keywordLit(q);
  }, [q, ai]);
  const hits = lit ? lit.filter(Boolean).length : items.length;

  useEffect(() => {
    // The rest of the site is dark; this page is paper.
    const prev = [document.documentElement.style.background, document.body.style.background];
    document.documentElement.style.background = document.body.style.background = '#FAFAF9';
    return () => { [document.documentElement.style.background, document.body.style.background] = prev; };
  }, []);

  useEffect(() => {
    const onKey = (e) => {
      if (e.target.tagName === 'INPUT') return;
      if (['1', '2', '3'].includes(e.key)) setView(Number(e.key) - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const ask = async () => {
    const query = q.trim();
    if (query.length < 3) return;
    abort.current?.abort();
    const ctrl = new AbortController();
    abort.current = ctrl;
    setAi({ status: 'loading', answer: '', urls: null });
    try {
      const res = await aiSearch(query, { signal: ctrl.signal });
      if (ctrl.signal.aborted) return;
      setAi({ status: 'done', answer: res.answer, urls: new Set(res.results.map((r) => norm(r.item.href))) });
    } catch (err) {
      if (!ctrl.signal.aborted) setAi({ status: 'error', answer: '', urls: null });
    }
  };

  const open = (it) => {
    if (!it.url) return;
    if (/^https?:/.test(it.url)) window.open(it.url, '_blank', 'noopener,noreferrer');
    else navigate(it.url);
  };

  const flagships = items.filter((it) => it.flagship);

  return (
    <div className="ix-page">
    <div className="ix">
      <header className="ix-top">
        <Link to="/" className="ix-name">Dhruv Gupta</Link>
        <nav>
          <Link to="/projects">Projects</Link>
          <Link to="/updates">Updates</Link>
          <Link to="/chats">Writing</Link>
          <Link to="/resume">Resume</Link>
          <a href="https://github.com/dhruv575" target="_blank" rel="noreferrer">GitHub</a>
        </nav>
      </header>

      <p className="ix-bio">
        Currently building <a href="https://cosign.co/" target="_blank" rel="noreferrer">Cosign</a> at a16z
      </p>

      <form className="ix-ask" onSubmit={(e) => { e.preventDefault(); ask(); }}>
        <label htmlFor="ix-q" className="ix-sr">Filter projects or ask a question</label>
        <input
          id="ix-q"
          value={q}
          onChange={(e) => { setQ(e.target.value); if (ai.status !== 'idle') setAi({ status: 'idle', answer: '', urls: null }); }}
          placeholder="Filter, or ask: which projects use prediction-market data?"
          autoComplete="off"
        />
        <button type="submit" disabled={q.trim().length < 3}>{ai.status === 'loading' ? '…' : 'Ask'}</button>
      </form>
      {ai.status === 'done' && ai.answer && <p className="ix-answer">{ai.answer}</p>}
      {ai.status === 'error' && <p className="ix-answer ix-muted">Ask is unavailable right now; showing keyword matches.</p>}

      <div className="ix-bar">
        <div className="ix-views" role="tablist" aria-label="Arrange projects">
          {VIEWS.map((v, i) => (
            <button key={v} role="tab" aria-selected={view === i} className={view === i ? 'on' : ''} onClick={() => setView(i)}>
              <kbd>{i + 1}</kbd>{v}
            </button>
          ))}
        </div>
        <span className="ix-count">{lit ? `${hits} of ${items.length} match` : `${items.length} projects · one square each`}</span>
      </div>

      <Morph items={items} view={view} lit={lit} onPick={open} height={typeof window !== 'undefined' && window.innerWidth < 600 ? 380 : 420} />

      <div className="ix-legend">
        {TYPES.map((t) => <span key={t}><i style={{ background: TYPE_COLOR[t] }} />{TYPE_NAME[t]}</span>)}
      </div>

      <section className="ix-table">
        <div className="ix-row ix-hd"><span>Since</span><span>Project</span><span>What it is</span><span>Type</span></div>
        {flagships.map((it, i) => {
          const idx = items.indexOf(it);
          const dim = lit && !lit[idx];
          return (
            <a key={it.name} className={`ix-row${dim ? ' dim' : ''}`} href={it.url} target={/^https?:/.test(it.url) ? '_blank' : undefined} rel="noreferrer"
              onClick={(e) => { if (!/^https?:/.test(it.url)) { e.preventDefault(); navigate(it.url); } }}>
              <span className="ix-mono">{it.created ? it.created.slice(0, 4) : '—'}</span>
              <span>{it.name}</span>
              <span className="ix-desc">{it.desc}</span>
              <span className="ix-mono"><i style={{ background: TYPE_COLOR[it.type] }} />{TYPE_NAME[it.type]}</span>
            </a>
          );
        })}
      </section>

      <section className="ix-log">
        <h2>Log</h2>
        {LOG.map((l) => (
          <Link key={l.text} to={l.href} className="ix-logrow"><span className="ix-mono">{l.date}</span><span>{l.text}</span></Link>
        ))}
      </section>
    </div>
    </div>
  );
}
