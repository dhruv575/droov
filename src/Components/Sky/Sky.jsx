import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { items, TYPES, TYPE_NAME } from './projects';
import { place as layout } from './layout';
import { clock, covered } from './clock';
import { readSky, setSky } from './skyStore';
import './Sky.css';

const RAD = Math.PI / 180;
const REST = 0;    // degrees of trail behind each star when nothing moves
const LONG = 110;  // the same, with the shutter held open
const TURN = 0.05; // degrees a second: you'd have to wait to notice

// The Little Dipper and Cassiopeia: [right ascension in hours, declination in degrees].
// The Big Dipper is on the bear.
const DIPPERS = [
  [17.537, 86.59], [16.766, 82.04], [15.734, 77.79], [14.845, 74.16], [15.345, 71.83], [16.292, 75.76],
  [0.153, 59.15], [0.675, 56.54], [0.945, 60.72], [1.43, 60.24], [1.907, 63.67],
].map(([ra, dec]) => ({ a: -ra * 15, r: 90 - dec, s: 1.25, b: 0.85 }));

const seeded = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

// Many faint stars, few bright ones, each with its own flicker.
const FIELD = (() => {
  const rnd = seeded(575);
  return Array.from({ length: 620 }, () => {
    const m = rnd() ** 5;
    return { a: rnd() * 360, r: 4 + Math.sqrt(rnd()) * 150, s: 0.55 + m * 1.1, b: 0.34 + m * 0.66, f: 0.4 + rnd() * 1.8, o: rnd() * 7 };
  });
})();

// The Milky Way: a crooked band of dust lying across the pole.
const DUST = (() => {
  const rnd = seeded(2026);
  const bell = () => (rnd() + rnd() + rnd() + rnd() - 2) / 2;
  return Array.from({ length: 1500 }, () => {
    const along = (rnd() - 0.5) * 290;
    const rift = Math.sin(along * 0.045) * 9;
    const across = 34 + rift + bell() * (20 + Math.abs(along) * 0.06);
    const gap = Math.abs(across - 34 - rift - Math.sin(along * 0.11) * 4) < 2.4 ? 0.25 : 1;  // the dark lane down its middle
    return { a: Math.atan2(across, along) / RAD, r: Math.hypot(along, across), b: (0.16 + rnd() * 0.34) * gap, s: rnd() > 0.9 ? 1.3 : 0.9 };
  });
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
      out[i] = { a: start + 8 + ((span - 16) * (k + 0.5)) / own.length, r: 13 + ((k * 0.618) % 1) * 32 + rnd() * 3, s: 2.6 };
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

// Each type's constellation, drawn faintly all the time.
const FIGURES = TYPES.flatMap((type) => constellation(items.map((it) => it.type === type)));

/** The night sky behind every page. It turns; the pole star doesn't. */
export default function Sky() {
  const canvas = useRef(null);
  const [tip, setTip] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    const el = canvas.current;
    const ctx = el.getContext('2d');
    const small = window.innerWidth < 960;
    const field = small ? FIELD.slice(0, 300) : FIELD; const dust = small ? DUST.slice(0, 600) : DUST;
    const back = document.createElement('canvas'); const bg = back.getContext('2d'); let drawn = '';
    const points = PROJECTS.map(() => [0, 0]);
    let W = 0; let H = 0; let px = 0; let py = 0; let scale = 1;
    let ink = '#fff'; let blue = '#60a5fa';
    let turn = siderealNow();
    let exposure = 0; let push = 0;
    let meteorAt = performance.now() + 7000; let meteor = [window.innerWidth * 0.5, window.innerHeight * 0.12, 1];
    let hover = -1; let overPole = false; let onBear = false; let mouse = null;
    let lit = null; let lines = [];
    let scroll = window.scrollY;

    const colours = () => {
      const css = getComputedStyle(el);
      ink = css.color; blue = css.outlineColor; drawn = '';
    };
    const size = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = document.documentElement.clientWidth; H = window.innerHeight;
      el.width = W * dpr; el.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const soft = Math.min(dpr, 1.5);  // faint things don't need every pixel
      back.width = W * soft; back.height = H * soft; bg.setTransform(soft, 0, 0, soft, 0, 0); drawn = '';
      ({ px, py, scale } = layout());
    };
    const place = (star, back = 0) => {
      const h = (turn + star.a - back) * RAD;
      return [px - star.r * scale * Math.sin(h), py - star.r * scale * Math.cos(h)];
    };
    const disc = (x, y, r) => { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); };

    // The far sky: dust, faint stars and their trails. It barely moves, so it's painted once and reused.
    const paintBack = () => {
      bg.clearRect(0, 0, W, H); bg.fillStyle = ink; bg.strokeStyle = ink; bg.lineCap = 'butt';
      const open = Math.min(1, exposure / 60);
      for (const grain of dust) {
        const [x, y] = place(grain);
        if (x > 0 && x < W && y > 0 && y < H) { bg.globalAlpha = grain.b * (1 - open * 0.45); bg.fillRect(x, y, grain.s, grain.s); }
      }
      const arc = exposure * RAD;
      const far = Math.hypot(Math.max(px, W - px), Math.max(py, H - py));
      const streak = (star, bright, wide) => {
        const rr = star.r * scale;
        if (rr > far || rr * arc < 1) return;
        const from = -Math.PI / 2 - (turn + star.a) * RAD;
        bg.lineWidth = wide;
        for (let k = 0; k < 4; k += 1) {  // each pass shorter and laid on top, so the light fades towards the tail
          bg.globalAlpha = bright * (0.10 + 0.07 * k);
          bg.beginPath(); bg.arc(px, py, rr, from, from + arc * [1, 0.72, 0.45, 0.2][k]); bg.stroke();
        }
      };
      if (exposure > 0.25) {
        for (const star of field) streak(star, star.b, star.s * 1.35);
        for (const star of DIPPERS) streak(star, 1, 1.5);
        for (const star of PROJECTS) streak(star, 1.35, 1.7);
      }
      for (const star of field) {
        const [x, y] = place(star);
        if (x < -4 || x > W + 4 || y < -4 || y > H + 4) continue;
        bg.globalAlpha = star.b; bg.beginPath(); bg.arc(x, y, star.s, 0, 7); bg.fill();
      }
      for (const star of DIPPERS) { const [x, y] = place(star); bg.globalAlpha = star.b; bg.beginPath(); bg.arc(x, y, star.s, 0, 7); bg.fill(); }
      if (W >= 960) {  // keep the rings quiet behind the words
        const left = W / 2 - 540; const veil = bg.createLinearGradient(left - 130, 0, left + 760, 0);
        veil.addColorStop(0, 'rgba(0,0,0,0)'); veil.addColorStop(0.18, 'rgba(0,0,0,0.86)'); veil.addColorStop(0.58, 'rgba(0,0,0,0.86)'); veil.addColorStop(1, 'rgba(0,0,0,0)');
        bg.globalAlpha = 1; bg.globalCompositeOperation = 'destination-out'; bg.fillStyle = veil; bg.fillRect(0, 0, W, H); bg.globalCompositeOperation = 'source-over';
      }
    };

    const draw = (now) => {
      const { hot } = readSky();
      ctx.clearRect(0, 0, W, H);
      const key = `${Math.round(turn * 25)}|${Math.round(exposure * 5)}`;
      if (key !== drawn) { drawn = key; paintBack(); }
      ctx.globalAlpha = 1; ctx.drawImage(back, 0, 0, W, H);
      const tw = now / 1000;

      // A shooting star, now and then.
      if (now > meteorAt + 900) { meteorAt = now + 6000 + Math.random() * 9000; meteor = [W * (0.25 + Math.random() * 0.7), H * (0.08 + Math.random() * 0.3), Math.random() > 0.5 ? 1 : -1]; }
      if (now > meteorAt && !time.still.matches) {
        const k = (now - meteorAt) / 900; const [mx, my, way] = meteor;
        const hx = mx + way * k * 330; const hy = my + k * 120;
        const tail = ctx.createLinearGradient(hx, hy, hx - way * 130, hy - 47);
        tail.addColorStop(0, ink); tail.addColorStop(1, 'transparent');
        ctx.globalAlpha = Math.sin(k * Math.PI) * 0.8; ctx.strokeStyle = tail; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx - way * 130, hy - 47); ctx.stroke();
      }

      PROJECTS.forEach((star, i) => { points[i] = place(star); });

      const web = lines.length ? lines : FIGURES;
      ctx.globalAlpha = lines.length ? 0.6 : 0.17; ctx.strokeStyle = lines.length ? blue : ink; ctx.lineWidth = 1;
      ctx.beginPath();
      web.forEach(([i, j]) => {
        const [ax, ay] = points[i]; const [bx, by] = points[j]; const d = Math.hypot(bx - ax, by - ay) || 1;
        const ux = ((bx - ax) / d) * 8; const uy = ((by - ay) / d) * 8;  // stop short of each star
        if (d > 18) { ctx.moveTo(ax + ux, ay + uy); ctx.lineTo(bx - ux, by - uy); }
      });
      ctx.stroke();

      const count = lit ? lit.filter(Boolean).length : 0;
      PROJECTS.forEach((star, i) => {
        const on = lit ? lit[i] : false;
        const top = i === hover || i === hot;
        const [x, y] = points[i];
        ctx.fillStyle = on || top ? blue : ink;
        const bright = lit && !on && !top ? 0.25 : 1;
        const beat = time.still.matches ? 1 : 0.88 + 0.12 * Math.sin(tw * 1.1 + i * 2.4);
        ctx.globalAlpha = 0.10 * bright; disc(x, y, star.s * (top ? 4.6 : 3.1) * beat);
        if (top || on || i % 4 === 0) {
          const ray = star.s * (top ? 6.5 : 4) * beat;
          ctx.globalAlpha = 0.5 * bright; ctx.fillRect(x - ray, y - 0.5, ray * 2, 1); ctx.fillRect(x - 0.5, y - ray, 1, ray * 2);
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
      const breathe = time.still.matches ? 0 : Math.sin(now / 900) * 0.6;
      ctx.fillStyle = ink; ctx.globalAlpha = 1;
      disc(px, py, 4.6);
      for (let d = 0; d < 8; d += 1) {
        const n = d % 2 ? 3 : 6;
        const ang = d * 45 * RAD;
        for (let k = 1; k <= n; k += 1) {
          const far = 5 + k * (d % 2 ? 5 : 6.2) + (overPole || exposure > 60 ? k : 0);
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
      else if (pole) setTip({ i: -1, x: Math.min(px - 130, W - 276), y: py + 56 });
      else setTip(null);
    };

    const step = (now, dt) => {
      const y = window.scrollY; const moved = y - scroll; scroll = y;
      push += Math.abs(moved) * 0.035; push *= Math.exp(-dt * 3.4);
      if (hover < 0) turn += TURN * Math.min(dt, 1);
      turn += moved * 0.012;
      const { open } = readSky();
      const goal = (open ? LONG : REST) + Math.min(30, push);
      exposure += (goal - exposure) * (1 - Math.exp(-dt * (open ? 1.5 : 5)));
      if (Math.abs(goal - exposure) < 0.1) exposure = goal;
      draw(now);
      pick();
      return moved !== 0 || Math.abs(goal - exposure) > 0.3 || hover >= 0 || now > meteorAt;
    };
    const time = clock(step, covered);

    const inSky = (e) => !(e.target instanceof Element) || !e.target.closest('[data-solid], a, button, input');
    const onMove = (e) => { mouse = e.pointerType !== 'touch' && inSky(e) ? [e.clientX, e.clientY] : null; if (time.still.matches) pick(); };
    const onLeave = () => { mouse = null; if (time.still.matches) pick(); };
    // The page moved under the pointer, so whatever it was over is out of date.
    const onScroll = () => { mouse = null; if (time.still.matches) pick(); };
    const onClick = (e) => {
      if (!inSky(e) || String(window.getSelection())) return;
      mouse = [e.clientX, e.clientY]; pick();
      if (overPole || onBear) { window.dispatchEvent(new Event('bear-rear')); time.wake(); return; }
      const it = items[hover];
      if (!it?.url) return;
      if (/^https?:/.test(it.url)) window.open(it.url, '_blank', 'noopener,noreferrer');
      else navigate(it.url);
    };
    const onSky = () => {
      const next = readSky().lit;
      if (next !== lit) { lit = next; lines = lit ? constellation(lit) : []; }
      time.wake();
    };
    const onSize = () => { size(); time.wake(); };
    const theme = new MutationObserver(() => { colours(); time.wake(); });
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

    size(); colours();
    if (time.still.matches || window.location.pathname !== '/' || window.scrollY > 80) setSky({ open: true }, true);
    onSky(); time.start();
    window.addEventListener('resize', onSize);
    window.addEventListener('pointermove', onMove, { passive: true });
    document.documentElement.addEventListener('pointerleave', onLeave);
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('click', onClick);
    window.addEventListener('sky', onSky);
    return () => {
      time.stop(); theme.disconnect();
      document.documentElement.style.cursor = '';
      window.removeEventListener('resize', onSize);
      window.removeEventListener('pointermove', onMove);
      document.documentElement.removeEventListener('pointerleave', onLeave);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('click', onClick);
      window.removeEventListener('sky', onSky);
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
            <><b>Dhruva, the pole star</b><span>Click to open or close the shutter.</span></>
          )}
        </div>
      )}
    </>
  );
}
