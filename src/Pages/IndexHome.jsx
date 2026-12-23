import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Shell from '../Components/Site/Shell';
import { items, TYPES, TYPE_NAME } from '../Components/Sky/projects';
import { setSky } from '../Components/Sky/skyStore';
import { aiSearch } from '../lib/aiSearch';
import career from '../Data/career.json';
import writing from '../Data/writing.json';
import updatesData from '../Data/updates.json';
import './IndexHome.css';

const SYN = {
  prediction: 'markets', market: 'markets', markets: 'markets', polymarket: 'markets', forecast: 'markets', forecasting: 'markets', trading: 'markets',
  game: 'play', games: 'play', play: 'play', fun: 'play',
  data: 'data', story: 'data', stories: 'data', journalism: 'data', drops: 'data', research: 'data',
  product: 'products', products: 'products', app: 'products', apps: 'products', tool: 'products', tools: 'products',
};
const FIRST = 8;
const norm = (u) => (u || '').replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/[?#].*$/, '').replace(/\/$/, '').toLowerCase();
const external = (u) => /^https?:/.test(u || '');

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

const updates = updatesData
  .filter((u) => !/draft/i.test(u.description || ''))
  .map((u) => ({ date: u.date, title: u.title, to: `/updates/${u.title.replace(/\s+/g, '-').toLowerCase()}` }));

const Go = ({ href, children, ...rest }) => (external(href)
  ? <a href={href} target="_blank" rel="noreferrer" {...rest}>{children}</a>
  : <Link to={href} {...rest}>{children}</Link>);

export default function IndexHome() {
  const [type, setType] = useState(null);
  const [q, setQ] = useState('');
  const [all, setAll] = useState(false);
  const [ai, setAi] = useState({ status: 'idle', answer: '', urls: null });
  const abort = useRef(null);

  const lit = useMemo(() => {
    if (ai.status === 'done' && ai.urls?.size) {
      const hits = items.map((it) => ai.urls.has(norm(it.url)));
      if (hits.some(Boolean)) return hits;
    }
    return keywordLit(q) || (type ? items.map((it) => it.type === type) : null);
  }, [q, ai, type]);

  useEffect(() => { setSky({ lit }); }, [lit]);
  useEffect(() => () => { abort.current?.abort(); setSky({ lit: null, hot: -1 }); }, []);

  const found = items.map((it, i) => ({ it, i })).filter(({ it, i }) => (lit ? lit[i] : it.flagship));
  const rows = all ? found : found.slice(0, FIRST);

  const typed = (next) => { setQ(next); setType(null); setAll(false); if (ai.status !== 'idle') { abort.current?.abort(); setAi({ status: 'idle', answer: '', urls: null }); } };
  const ask = async () => {
    const query = q.trim();
    if (query.length < 3) return;
    abort.current?.abort();
    const ctrl = new AbortController();
    abort.current = ctrl;
    setAi({ status: 'loading', answer: '', urls: null });
    try {
      const res = await aiSearch(query, { signal: ctrl.signal });
      if (!ctrl.signal.aborted) setAi({ status: 'done', answer: res.answer, urls: new Set(res.results.map((r) => norm(r.item.href))) });
    } catch {
      if (!ctrl.signal.aborted) setAi({ status: 'error', answer: '', urls: null });
    }
  };

  return (
    <Shell bare>
      <section className="home-hero">
        <h1>Dhruv Gupta</h1>
        <div className="home-actions">
          <Link className="site-button" to="/resume">Resume</Link>
          <a className="site-button quiet" href="https://x.com/droovg" target="_blank" rel="noreferrer">Follow on X</a>
        </div>
        <p>
          I'm building <a href="https://cosign.co/" target="_blank" rel="noreferrer">Cosign</a> at a16z and studying artificial
          intelligence at Penn. Before this I made things at Jane Street, MTS and Polymarket.
        </p>
        <p>
          My name is Sanskrit for the pole star, the one the rest of the sky turns around. The bear is Ursa Major, which never
          stops circling it. The bright stars are {items.length} projects I've made.
        </p>
      </section>

      <section className="home-card" data-solid>
        <h2>Projects</h2>
        <form className="home-ask" onSubmit={(e) => { e.preventDefault(); ask(); }}>
          <input aria-label="Filter projects or ask a question" value={q} onChange={(e) => typed(e.target.value)} placeholder="Filter, or ask a question" autoComplete="off" />
          <button type="submit" className="site-button" disabled={q.trim().length < 3 || ai.status === 'loading'}>{ai.status === 'loading' ? 'Asking' : 'Ask'}</button>
        </form>
        <div className="home-pills" role="group" aria-label="Show one type of project">
          {[null, ...TYPES].map((t) => (
            <button key={t || 'all'} type="button" aria-pressed={!q && type === t} onClick={() => { typed(''); setType(t); }}>
              {t ? TYPE_NAME[t] : 'Highlights'}{t && <i>{items.filter((it) => it.type === t).length}</i>}
            </button>
          ))}
        </div>
        <div aria-live="polite">
          {ai.status === 'done' && ai.answer && <p className="home-answer">{ai.answer}</p>}
          {ai.status === 'error' && <p className="home-answer">Ask isn't available right now. These are keyword matches.</p>}
          {!found.length && <p className="home-answer">No projects match “{q}”.</p>}
        </div>
        <div onPointerLeave={() => setSky({ hot: -1 })}>
          {rows.map(({ it, i }) => (
            <Go key={it.name} href={it.url} className="home-row" onPointerEnter={() => setSky({ hot: i })} onFocus={() => setSky({ hot: i })} onBlur={() => setSky({ hot: -1 })}>
              <b>{it.name}</b><span>{it.desc}</span><em>{it.created?.slice(0, 4)}</em>
            </Go>
          ))}
        </div>
        {found.length > FIRST && <button type="button" className="home-more" onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show all ${found.length}`}</button>}
      </section>

      <section className="home-card" data-solid>
        <h2>Career</h2>
        <ol className="home-line">
          {career.map((c) => (
            <li key={c.name}>
              <div><h3>{c.href ? <Go href={c.href}>{c.name}</Go> : c.name}</h3><time>{c.dates}</time></div>
              <em>{c.role}</em>
              {c.text && <p>{c.text}</p>}
            </li>
          ))}
        </ol>
      </section>

      <section className="home-card" data-solid>
        <h2>Writing</h2>
        {writing.map((w) => <Go key={w.href} href={w.href.startsWith('/preview') ? `https://www.droov.info${w.href}` : w.href} className="home-row two"><b>{w.title}</b><span>{w.description}</span></Go>)}
        {updates.map((u) => <Go key={u.to} href={u.to} className="home-row two"><b>{u.title} update</b><span>What I was building and learning, {u.date}.</span></Go>)}
        <Link className="home-more" to="/chats">All writing</Link>
      </section>
    </Shell>
  );
}
