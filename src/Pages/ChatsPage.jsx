import React from 'react';
import { Link } from 'react-router-dom';
import Shell, { PageHead } from '../Components/Site/Shell';
import chatsData from '../Data/chats.json';
import researchData from '../Data/research.json';
import writingData from '../Data/writing.json';

const slug = (s) => s.replace(/\s+/g, '-').toLowerCase();
const byDate = (a, b) => new Date(b.date) - new Date(a.date);

const SUBSTACK = [
  {
    href: 'https://droovg.substack.com/p/competition-and-the-venture-fueled',
    title: 'Competition and the Venture-fueled Race to the Bottom',
    text: "Kalshi & Polymarket's, OpenAI & Anthropic; OpenClaw, Conway, and other scams",
  },
];
const POLYMARKET = [
  { href: 'https://news.polymarket.com/p/play-by-play', title: 'Play by Play', text: 'The exact moments Polymarket traders called the Supreme Court tariff ruling' },
  { href: 'https://news.polymarket.com/p/red-tilt', title: 'Red Tilt?', text: 'Polymarket bros overweight Republicans, right?' },
];

const Row = ({ meta, title, text, href, to }) => {
  const body = (
    <>
      <span className="site-row-meta">{meta}</span>
      <div>
        <div className="site-row-title">{title}</div>
        {text && <p className="site-row-text">{text}</p>}
      </div>
    </>
  );
  return to
    ? <Link className="site-row" to={to}>{body}</Link>
    : <a className="site-row" href={href} target="_blank" rel="noreferrer">{body}</a>;
};

export default function ChatsPage() {
  return (
    <Shell>
      <PageHead title="Writing">Essays, research on prediction markets, and longer notes on old projects.</PageHead>

      <section className="site-section">
        <h2>On X <a href="https://x.com/droovg" target="_blank" rel="noreferrer">@droovg →</a></h2>
        <div className="site-list">
          {writingData.map((p) => <Row key={p.href} meta={p.kind} title={p.title} text={p.description} {...(p.href.startsWith('/') ? { to: p.href } : { href: p.href })} />)}
        </div>
      </section>

      <section className="site-section">
        <h2>Substack <a href="https://substack.com/@droovg" target="_blank" rel="noreferrer">All posts →</a></h2>
        <div className="site-list">{SUBSTACK.map((p) => <Row key={p.href} meta="Essay" {...p} />)}</div>
      </section>

      <section className="site-section">
        <h2>For Polymarket <a href="https://news.polymarket.com/" target="_blank" rel="noreferrer">All posts →</a></h2>
        <div className="site-list">{POLYMARKET.map((p) => <Row key={p.href} meta="Research" {...p} />)}</div>
      </section>

      <section className="site-section">
        <h2>Prediction-market research</h2>
        <div className="site-list">
          {[...researchData].sort(byDate).map((r) => (
            <Row key={r.title} meta={r.date} title={r.title} text={r.description} to={`/research/${slug(r.chatTitle || r.title)}`} />
          ))}
        </div>
      </section>

      <section className="site-section">
        <h2>Project notes</h2>
        <div className="site-list">
          {[...chatsData].sort(byDate).map((c) => (
            <Row key={c.title} meta={c.date} title={c.title} text={c.description} to={`/chats/${slug(c.chatTitle || c.title)}`} />
          ))}
        </div>
      </section>
    </Shell>
  );
}
