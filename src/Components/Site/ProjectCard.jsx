import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { slug } from '../Sky/projects';
import { setSky } from '../Sky/skyStore';
import './ProjectCard.css';

const WIDE = 1280;  // embedded sites are laid out at laptop size, then scaled to fit
const host = (u) => u.replace(/^https?:\/\/(www\.)?/, '').replace(/[/?].*$/, '');
const roomy = () => window.matchMedia('(hover: hover) and (min-width: 720px)').matches && !navigator.connection?.saveData;

/** A project with the real thing inside it. A still shows first; the site loads once you stop on it. */
export default function ProjectCard({ it, index, tech, big }) {
  const frame = useRef(null);
  const [scale, setScale] = useState(0.55);
  const [near, setNear] = useState(false);
  const [live, setLive] = useState(false);
  const [ready, setReady] = useState(false);
  const [playing, setPlaying] = useState(false);
  const outside = /^https?:/.test(it.url);
  const embeds = outside && !it.still;

  useEffect(() => {
    const el = frame.current;
    const fit = new ResizeObserver(() => setScale(el.clientWidth / WIDE));
    fit.observe(el);
    let wait;
    const watch = new IntersectionObserver(([e]) => {
      clearTimeout(wait);
      setNear(e.isIntersecting);
      if (e.isIntersecting) {
        const r = e.boundingClientRect;
        setSky({ look: [r.left + r.width / 2, window.innerHeight / 2] }, true);
        if (embeds && roomy()) wait = setTimeout(() => setLive(true), 450);
      } else {
        wait = setTimeout(() => { setLive(false); setReady(false); setPlaying(false); }, 1500);
      }
    }, { rootMargin: '-22% 0px -22% 0px', threshold: 0.35 });
    watch.observe(el);
    return () => { clearTimeout(wait); fit.disconnect(); watch.disconnect(); };
  }, [embeds]);

  const Title = outside ? 'a' : Link;
  const link = outside ? { href: it.url, target: '_blank', rel: 'noreferrer' } : { to: it.url };
  const play = () => { setLive(true); setPlaying(true); };

  return (
    <article className={`pc${big ? ' big' : ''}`} onPointerEnter={() => index >= 0 && setSky({ hot: index })} onPointerLeave={() => setSky({ hot: -1 })}>
      <div ref={frame} className={`pc-frame${playing ? ' playing' : ''}`}>
        {it.video
          ? <video src={it.video} muted loop playsInline preload={near ? 'auto' : 'none'} controls={playing} ref={(v) => { if (v) { if (near) v.play().catch(() => {}); else v.pause(); } }} />
          : <img src={`/shots/${slug(it.name)}-640.webp`} srcSet={`/shots/${slug(it.name)}-640.webp 640w, /shots/${slug(it.name)}.webp 1280w`} sizes={big ? '(max-width: 760px) 92vw, 710px' : '(max-width: 720px) 92vw, 350px'} alt={`${it.name}, as it looks when you open it`} width="1280" height="800" loading="lazy" decoding="async" />}
        {live && (
          <iframe
            src={it.url} title={it.name} className={ready || playing ? 'ready' : ''} onLoad={() => setTimeout(() => setReady(true), 1400)}
            style={{ transform: `scale(${scale})` }} inert={playing ? undefined : ''} tabIndex={playing ? 0 : -1}
            sandbox="allow-scripts allow-same-origin allow-forms allow-popups" referrerPolicy="no-referrer"
          />
        )}
        {!playing && (embeds
          ? <button type="button" className="pc-cover" onClick={play} aria-label={`Use ${it.name} here`}><span>Click to use</span></button>
          : <Title className="pc-cover" aria-label={`Open ${it.name}`} {...link}><span>{outside ? 'Open site' : 'Watch the demo'}</span></Title>)}
      </div>
      <div className="pc-text">
        <h3><Title {...link}>{it.name}</Title></h3>
        <Title className="pc-link" {...link}>{outside ? host(it.url) : 'Demo'}</Title>
        {it.desc && <p>{it.desc}</p>}
        {tech?.length > 0 && <p className="pc-tech">{tech.join(', ')}</p>}
      </div>
    </article>
  );
}
