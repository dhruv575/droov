import React, { useEffect } from 'react';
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

/** The frame every page shares: name and nav on top, links at the bottom. */
export default function Shell({ children, wide = false }) {
  return (
    <div className="site">
      <div className={`site-inner${wide ? ' wide' : ''}`}>
        <header className="site-top">
          <Link to="/" className="site-name">Dhruv Gupta</Link>
          <nav>
            <NavLink to="/projects">Projects</NavLink>
            <NavLink to="/updates">Updates</NavLink>
            <NavLink to="/chats">Writing</NavLink>
            <NavLink to="/resume">Resume</NavLink>
          </nav>
        </header>
        <main>{children}</main>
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
  useEffect(() => { document.title = `${title} · Dhruv Gupta`; }, [title]);
  return (
    <div className="site-head">
      <h1>{title}</h1>
      {children && <p>{children}</p>}
    </div>
  );
}
