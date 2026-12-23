import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { items, TYPES, TYPE_NAME } from './projects';
import { place as layout } from './layout';
import { readSky } from './skyStore';
import './Sky.css';

const RAD = Math.PI / 180;
const REST = 15;   // degrees of trail behind each star
const LONG = 110;  // the same, with the shutter held open
const TURN = 0.7;  // degrees a second

// The Little Dipper and Cassiopeia: [right ascension in hours, declination in degrees].
// The Big Dipper is on the bear.
const DIPPERS = [
  [17.537, 86.59], [16.766, 82.04], [15.734, 77.79], [14.845, 74.16], [15.345, 71.83], [16.292, 75.76],
  [0.153, 59.15], [0.675, 56.54], [0.945, 60.72], [1.43, 60.24], [1.907, 63.67],
].map(([ra, dec]) => ({ a: -ra * 15, r: 90 - dec, s: 2.4 }));

const seeded = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

const FIELD = (() => {
  const rnd = seeded(575);
  return Array.from({ length: 460 }, () => ({ a: rnd() * 360, r: 5 + Math.sqrt(rnd()) * 150, s: rnd() > 0.85 ? 1.7 : 1.1 }));
})();

// Each type of project gets its own slice of sky, so its constellation stays in one piece.
const PROJECTS = (() => {
  const rnd = seeded(91);
  const out = new Array(items.length);
  let start = 0;
  TYPES.forEach((type) => {
    const own = items.map((it, i) => i).filter((i) => items[i].type === type);
    const span = (360 * (own.length + 3)) / (items.length + 3 * TYPES.length);
    own.forEach((i, k) => {
      out[i] = { a: start + 8 + ((span - 16) * (k + 0.5)) / own.length, r: 13 + ((k * 0.618) % 1) * 32 + rnd() * 3, s: items[i].flagship ? 3.4 : 2.2 };
    });
    start += span;
  });
  return out;
})();

/** Local sidereal time in degrees, with longitude guessed from the visitor's timezone. */
function siderealNow() {
  const days = Date.now() / 86400000 + 2440587.5 - 2451545;
  return (280.46 + 360.98564737 * days - new Date().getTimezoneOffset() / 4) % 360;
}

/** Shortest set of lines joining the lit stars. */
function constellation(lit) {
  const on = PROJECTS.map((_, i) => i).filter((i) => lit[i]);
  const at = (i) => [PROJECTS[i].r * Math.sin(PROJECTS[i].a * RAD), PROJECTS[i].r * Math.cos(PROJECTS[i].a * RAD)];
  const joined = on.slice(0, 1);
  const rest = new Set(on.slice(1));
  const lines = [];
  while (rest.size) {
    let best = null;
    joined.forEach((i) => rest.forEach((j) => {
      const [ax, ay] = at(i); const [bx, by] = at(j);
      const d = Math.hypot(ax - bx, ay - by);
      if (!best || d < best.d) best = { d, i, j };
    }));
    lines.push([best.i, best.j]);
    joined.push(best.j);
    rest.delete(best.j);
  }
  return lines;
}

/** The night sky behind every page. It turns; the pole star doesn't. */
export default function Sky() {
  const canvas = useRef(null);
  const [tip, setTip] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    const el = canvas.current;
    const ctx = el.getContext('2d');
    const still = window.matchMedia('(prefers-reduced-motion: reduce)');
    const points = PROJECTS.map(() => [0, 0]);
    let W = 0; let H = 0; let px = 0; let py = 0; let scale = 1;
    let ink = '#fff'; let blue = '#60a5fa';
    let turn = siderealNow();
    let exposure = 0; let held = false; let push = 0;
    let hover = -1; let overPole = false; let onBear = false; let mouse = null;
    let lit = null; let lines = [];
    let scroll = window.scrollY; let last = performance.now(); let raf = 0;

    const colours = () => {
      const css = getComputedStyle(el);
      ink = css.color; blue = css.outlineColor;
    };
    const size = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = document.documentElement.clientWidth; H = window.innerHeight;
      el.width = W * dpr; el.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ({ px, py, scale } = layout());
    };
    const place = (star, back = 0) => {
      const h = (turn + star.a - back) * RAD;
      return [px - star.r * scale * Math.sin(h), py - star.r * scale * Math.cos(h)];
    };
    const dot = (x, y, s) => ctx.fillRect(x - s / 2, y - s / 2, s, s);
    const disc = (x, y, r) => { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); };

    const draw = (now) => {
      const { hot } = readSky();
      ctx.clearRect(0, 0, W, H);

      // Trails, oldest dots first. Every star shares a brightness at each step.
      const steps = Math.max(1, Math.round(Math.min(64, exposure / 1.15)));
      ctx.fillStyle = ink;
      for (let k = steps; k >= 0; k -= 1) {
        const back = (exposure * k) / steps;
        const fade = 1 - k / (steps + 1);
        ctx.globalAlpha = 0.07 + 0.36 * fade * fade;
        for (const star of FIELD) {
          const [x, y] = place(star, back);
          if (x > -4 && x < W + 4 && y > -4 && y < H + 4) dot(x, y, star.s);
        }
        ctx.globalAlpha = 0.1 + 0.75 * fade * fade;
        for (const star of DIPPERS) { const [x, y] = place(star, back); dot(x, y, star.s); }
      }

      PROJECTS.forEach((star, i) => { points[i] = place(star); });

      if (lines.length) {
        ctx.globalAlpha = 0.55; ctx.strokeStyle = blue; ctx.lineWidth = 1; ctx.setLineDash([1.5, 5]); ctx.lineCap = 'round';
        ctx.beginPath();
        lines.forEach(([i, j]) => { ctx.moveTo(...points[i]); ctx.lineTo(...points[j]); });
        ctx.stroke(); ctx.setLineDash([]);
      }

      const count = lit ? lit.filter(Boolean).length : 0;
      PROJECTS.forEach((star, i) => {
        const on = lit ? lit[i] : false;
        const top = i === hover || i === hot;
        const [x, y] = points[i];
        ctx.fillStyle = on || top ? blue : ink;
        for (let k = 1; k <= 7; k += 1) {
          const [tx, ty] = place(star, (Math.min(exposure, 24) * k) / 7);
          ctx.globalAlpha = (lit && !on ? 0.1 : 0.45) * (1 - k / 8);
          disc(tx, ty, star.s * 0.45);
        }
        ctx.globalAlpha = lit && !on && !top ? 0.25 : 1;
        disc(x, y, star.s * (top ? 1.7 : on ? 1.2 : 1));
        if (i === hot || (on && count <= 9)) {
          ctx.font = '500 12px Geist, sans-serif'; ctx.fillStyle = ink; ctx.globalAlpha = 0.9;
          const flip = x > W - 150;
          ctx.textAlign = flip ? 'right' : 'left';
          ctx.fillText(items[i].name, x + (flip ? -10 : 10), y + 4);
        }
      });

      // The pole star: rays of dots, breathing slowly. It is the only thing that stays put.
      const breathe = still.matches ? 0 : Math.sin(now / 900) * 0.6;
      ctx.fillStyle = ink; ctx.globalAlpha = 1;
      disc(px, py, 4.6);
      for (let d = 0; d < 8; d += 1) {
        const n = d % 2 ? 3 : 6;
        const ang = d * 45 * RAD;
        for (let k = 1; k <= n; k += 1) {
          const far = 5 + k * (d % 2 ? 5 : 6.2) + (overPole || held ? k : 0);
          ctx.globalAlpha = Math.max(0, Math.min(1, 1.15 - k / (n + 1 + breathe)));
          disc(px + Math.sin(ang) * far, py + Math.cos(ang) * far, Math.max(0.6, 2.5 - k * (d % 2 ? 0.5 : 0.3)));
        }
      }
      ctx.globalAlpha = 1;
    };

    const pick = () => {
      let best = -1; let near = 18;
      let pole = false;
      const { bear } = readSky();
      const was = onBear;
      onBear = Boolean(mouse && bear) && Math.hypot((mouse[0] - bear[0]) / bear[2], (mouse[1] - bear[1]) / bear[3]) < 1;
      if (mouse && !onBear) {
        const [mx, my] = mouse;
        pole = Math.hypot(mx - px, my - py) < 34;
        if (!pole) points.forEach(([x, y], i) => { const d = Math.hypot(mx - x, my - y); if (d < near) { near = d; best = i; } });
      }
      if (best === hover && pole === overPole && was === onBear) return;
      hover = best; overPole = pole;
      document.documentElement.style.cursor = best >= 0 || pole || onBear ? 'pointer' : '';
      if (best >= 0) setTip({ i: best, x: Math.min(points[best][0] + 16, W - 276), y: Math.min(points[best][1] + 16, H - 130) });
      else if (pole && !held) setTip({ i: -1, x: Math.min(px - 130, W - 276), y: py + 56 });
      else setTip(null);
    };

    const frame = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const y = window.scrollY;
      push += Math.abs(y - scroll) * 0.05; push *= Math.exp(-dt * 5);
      if (hover < 0) turn += TURN * dt;
      turn += (y - scroll) * 0.025;
      scroll = y;
      const goal = (held ? LONG : REST) + Math.min(25, push);
      exposure += (goal - exposure) * (1 - Math.exp(-dt * 2.4));
      draw(now);
      pick();
      raf = requestAnimationFrame(frame);
    };
    const paintStill = () => { exposure = held ? LONG : REST; draw(0); pick(); };
    const start = () => {
      cancelAnimationFrame(raf);
      if (still.matches) paintStill();
      else if (!document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); }
    };

    const inSky = (e) => !(e.target instanceof Element) || !e.target.closest('[data-solid], a, button, input');
    const onMove = (e) => { mouse = e.pointerType !== 'touch' && inSky(e) ? [e.clientX, e.clientY] : null; if (still.matches) pick(); };
    const onLeave = () => { mouse = null; if (still.matches) pick(); };
    // The page moved under the pointer, so whatever it was over is out of date.
    const onScroll = () => { mouse = null; if (still.matches) pick(); };
    const onClick = (e) => {
      if (!inSky(e) || String(window.getSelection())) return;
      mouse = [e.clientX, e.clientY]; pick();
      if (overPole) { held = !held; setTip(null); window.dispatchEvent(new Event('bear-rear')); if (still.matches) paintStill(); return; }
      if (onBear) { window.dispatchEvent(new Event('bear-rear')); return; }
      const it = items[hover];
      if (!it?.url) return;
      if (/^https?:/.test(it.url)) window.open(it.url, '_blank', 'noopener,noreferrer');
      else navigate(it.url);
    };
    const onSky = () => {
      const next = readSky().lit;
      if (next !== lit) { lit = next; lines = lit ? constellation(lit) : []; }
      if (still.matches) paintStill();
    };
    const onSize = () => { size(); if (still.matches) paintStill(); };
    const theme = new MutationObserver(() => { colours(); if (still.matches) paintStill(); });
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

    size(); colours(); onSky(); start();
    window.addEventListener('resize', onSize);
    window.addEventListener('pointermove', onMove, { passive: true });
    document.documentElement.addEventListener('pointerleave', onLeave);
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('click', onClick);
    window.addEventListener('sky', onSky);
    document.addEventListener('visibilitychange', start);
    still.addEventListener('change', start);
    return () => {
      cancelAnimationFrame(raf); theme.disconnect();
      document.documentElement.style.cursor = '';
      window.removeEventListener('resize', onSize);
      window.removeEventListener('pointermove', onMove);
      document.documentElement.removeEventListener('pointerleave', onLeave);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('click', onClick);
      window.removeEventListener('sky', onSky);
      document.removeEventListener('visibilitychange', start);
      still.removeEventListener('change', start);
    };
  }, [navigate]);

  const it = tip && items[tip.i];
  return (
    <>
      <canvas ref={canvas} className="sky" aria-hidden="true" />
      {tip && (
        <div className="sky-tip" style={{ left: tip.x, top: tip.y }}>
          {it ? (
            <><b>{it.name}</b>{it.desc && <span>{it.desc}</span>}<em>{TYPE_NAME[it.type]}{it.created ? `, ${it.created.slice(0, 4)}` : ''}</em></>
          ) : (
            <><b>Dhruva, the pole star</b><span>Click it.</span></>
          )}
        </div>
      )}
    </>
  );
}
