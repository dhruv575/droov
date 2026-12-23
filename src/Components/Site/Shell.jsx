import React from 'react';
import { Link, NavLink } from 'react-router-dom';
import './Site.css';

export const SOCIALS = [
  { name: 'X', href: 'https://x.com/droovg' },
  { name: 'Instagram', href: 'https://www.instagram.com/droovg/' },
  { name: 'GitHub', href: 'https://github.com/dhruv575' },
  { name: 'LinkedIn', href: 'https://www.linkedin.com/in/dhruv-gupta-norcal/' },
  { name: 'Substack', href: 'https://substack.com/@droovg' },
  { name: 'Email', href: 'mailto:dhruv575@gmail.com' },
];

const NAV = [['/projects', 'Projects'], ['/updates', 'Updates'], ['/chats', 'Writing'], ['/resume', 'Resume']];
// Fetch a page's code as soon as someone reaches for its link.
const warm = (to) => { import('../../App').then((m) => m.preload(to)); };

/** The pole star, drawn in the same dots as the one in the sky. */
function Mark() {
  const dots = [[12, 12, 2.2]];
  for (let d = 0; d < 8; d += 1) {
    const ang = (d * Math.PI) / 4;
    (d % 2 ? [4.6] : [4.6, 7.8, 10.6]).forEach((r, k) => dots.push([12 + Math.sin(ang) * r, 12 + Math.cos(ang) * r, 1.3 - k * 0.3]));
  }
  return <svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">{dots.map(([x, y, r]) => <circle key={`${x}${y}`} cx={x} cy={y} r={r} />)}</svg>;
}

function ThemeButton() {
  const flip = () => {
    const root = document.documentElement;
    const next = root.dataset.theme === 'light' ? 'dark' : 'light';
    root.dataset.theme = next;
    try { localStorage.setItem('theme', next); } catch { /* private mode: lasts until reload */ }
  };
  return (
    <button type="button" className="site-theme" onClick={flip} aria-label="Switch between light and dark">
      <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.25" fill="none" stroke="currentColor" strokeWidth="1.5" /><path d="M8 1.75a6.25 6.25 0 0 1 0 12.5z" fill="currentColor" /></svg>
    </button>
  );
}

/** The frame every page shares. `bare` drops the card, for pages that bring their own. */
export default function Shell({ children, bare = false }) {
  return (
    <div className="site">
      <header className="site-top" data-solid>
        <div className="site-top-in">
          <Link to="/" className="site-name" aria-label="Dhruv Gupta, home"><Mark /><span>Dhruv Gupta</span></Link>
          <nav>
            {NAV.map(([to, name]) => <NavLink key={to} to={to} onPointerEnter={() => warm(to)} onFocus={() => warm(to)}>{name}</NavLink>)}
            <ThemeButton />
          </nav>
        </div>
      </header>
      <div className="site-inner">
        <main className={`site-main${bare ? '' : ' page'}`} data-solid={bare ? undefined : true}>{children}</main>
        <footer className="site-foot">
          {SOCIALS.map((s) => (
            <a key={s.name} href={s.href} target={s.href.startsWith('http') ? '_blank' : undefined} rel="noreferrer">{s.name}</a>
          ))}
        </footer>
      </div>
    </div>
  );
}

/** A page heading: a title and an optional one-line description. */
export function PageHead({ title, children }) {
  return (
    <div className="site-head">
      <h1>{title}</h1>
      {children && <p>{children}</p>}
    </div>
  );
}
