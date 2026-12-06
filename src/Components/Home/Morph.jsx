import React, { useEffect, useMemo, useRef, useState } from 'react';
import './Morph.css';

export const TYPES = ['markets', 'products', 'data', 'play'];
export const TYPE_NAME = { markets: 'Markets', products: 'Products', data: 'Data stories', play: 'Games' };
export const TYPE_COLOR = { markets: '#1F4FE0', products: '#0F0F0E', data: '#D9481F', play: '#0E8F5F' };
export const VIEWS = ['By type', 'Over time', 'By size'];

const Y1 = Date.parse('2027-01-01');
const DUR = 380; // ms per move
const STAGGER = 140; // ms spread across items
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
const easeOut = (t) => 1 - Math.pow(1 - t, 4);

/** Target {x, y, s} for every item in each view, in CSS pixels. */
function layout(items, w, h) {
  const pad = 8;
  const out = [[], [], []];
  const axes = [[], [], []];

  // 0 · By type: a waffle block per type, four along a baseline (2 x 2 on phones).
  const narrow = w < 600;
  const cols = narrow ? 2 : 4, rows = narrow ? 2 : 1;
  const colW = (w - pad * 2) / cols, rowH0 = (h - 10) / rows;
  const maxN = Math.max(...TYPES.map((t) => items.filter((it) => it.type === t).length));
  const per = Math.max(3, Math.ceil(Math.sqrt(maxN * 1.1)));
  const cell = Math.min((colW - 28) / per, (rowH0 - 60) / Math.ceil(maxN / per), 44);
  const s0 = cell - Math.max(2, Math.round(cell * 0.12));
  TYPES.forEach((t, ci) => {
    const cx0 = pad + (ci % cols) * colW, base = (Math.floor(ci / cols) + 1) * rowH0 - 30;
    const list = items.map((it, i) => [it, i]).filter(([it]) => it.type === t)
      .sort((a, b) => (b[0].flagship - a[0].flagship) || ((a[0].created || '9') < (b[0].created || '9') ? -1 : 1));
    list.forEach(([, i], k) => {
      out[0][i] = { x: cx0 + (k % per) * cell, y: base - (Math.floor(k / per) + 1) * cell, s: s0 };
    });
    axes[0].push({ x: cx0, y: base + 10, text: `${TYPE_NAME[t]} · ${list.length}`, align: 'left' });
  });

  // 1 · Over time: one lane per type, stacked where projects share a month.
  const firstYear = Math.min(...items.filter((it) => it.created).map((it) => +it.created.slice(0, 4)));
  const Y0 = Date.parse(`${firstYear}-01-01`);
  const laneH = (h - 50) / 4;
  const undatedX = w - pad - 40;
  const tx = (d) => pad + 70 + ((Date.parse(d) - Y0) / (Y1 - Y0)) * (undatedX - pad - 120);
  const s1 = Math.min(16, laneH / 5);
  const stack = {};
  items.forEach((it, i) => {
    const lane = TYPES.indexOf(it.type);
    const x = it.created ? tx(it.created) : undatedX;
    const key = `${lane}:${Math.round(x / (s1 + 2))}`;
    const k = (stack[key] = (stack[key] || 0) + 1) - 1;
    out[1][i] = { x: Math.round(x / (s1 + 2)) * (s1 + 2), y: 10 + lane * laneH + laneH - 6 - (k + 1) * (s1 + 2), s: s1 };
  });
  TYPES.forEach((t, li) => axes[1].push({ x: pad, y: 10 + li * laneH + laneH - 18, text: TYPE_NAME[t], align: 'left' }));
  for (let y = firstYear; y < new Date(Y1).getUTCFullYear(); y++) axes[1].push({ x: tx(`${y}-01-01`), y: h - 22, text: String(y), align: 'center' });
  axes[1].push({ x: undatedX + 6, y: h - 22, text: 'Undated', align: 'center' });

  // 2 · By size: squares scaled by codebase size, packed in rows, biggest first.
  const order = items.map((it, i) => [it, i]).sort((a, b) => (b[0].size || 0) - (a[0].size || 0));
  const maxLog = Math.log10(1 + Math.max(...items.map((it) => it.size || 0)));
  const gap = 4;
  const pack = (scale) => {
    const res = []; let cx = pad, cy = 6, rowH = 0;
    order.forEach(([it, i]) => {
      const s = Math.max(10, Math.round(scale * Math.sqrt(Math.log10(1 + (it.size || 0)) / maxLog)));
      if (cx + s > w - pad) { cx = pad; cy += rowH + gap; rowH = 0; }
      res[i] = { x: cx, y: cy, s }; cx += s + gap; rowH = Math.max(rowH, s);
    });
    return { res, bottom: cy + rowH };
  };
  let scale = 140, packed = pack(scale);
  while (packed.bottom > h - 44 && scale > 16) { scale -= 4; packed = pack(scale); }
  out[2] = packed.res;
  axes[2].push({ x: pad, y: h - 22, text: 'Area grows with codebase size. The smallest squares have no public repo.', align: 'left' });
  return { out, axes };
}

const VS = `attribute vec2 aPos; attribute vec4 aCol; uniform vec2 uRes; varying vec4 vCol;
void main(){ vCol = aCol; vec2 p = aPos / uRes * 2.0 - 1.0; gl_Position = vec4(p.x, -p.y, 0.0, 1.0); }`;
const FS = `precision mediump float; varying vec4 vCol; void main(){ gl_FragColor = vec4(vCol.rgb * vCol.a, vCol.a); }`;

/**
 * Every project as a square. The same squares move between three views.
 * `lit` is an array of booleans (null = everything lit).
 */
export default function Morph({ items, view, lit, onPick, height = 420 }) {
  const wrapRef = useRef(null);
  const canvasRef = useRef(null);
  const state = useRef({ cur: [], from: [], to: [], t0: 0, alpha: [], hover: -1, axes: [] });
  const [hover, setHover] = useState(null);
  const [axes, setAxes] = useState([]);
  const [size, setSize] = useState({ w: 0, h: height });
  const colors = useMemo(() => items.map((it) => rgb(TYPE_COLOR[it.type])), [items]);
  const reduce = useMemo(() => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches, []);

  // Size tracking.
  useEffect(() => {
    const el = wrapRef.current;
    const ro = new ResizeObserver(([e]) => setSize({ w: Math.floor(e.contentRect.width), h: height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, [height]);

  // Retarget on view or size change.
  useEffect(() => {
    if (!size.w) return;
    const { out, axes: ax } = layout(items, size.w, size.h);
    const st = state.current;
    const first = st.cur.length === 0;
    st.from = first ? out[view].map((p) => ({ x: p.x, y: size.h + 20, s: p.s })) : st.cur.map((p) => ({ ...p }));
    st.to = out[view];
    st.t0 = performance.now();
    if (reduce) st.from = st.to.map((p) => ({ ...p }));
    if (first) st.cur = st.from.map((p) => ({ ...p }));
    setAxes(ax[view]);
  }, [items, view, size, reduce]);

  // WebGL loop.
  useEffect(() => {
    const cv = canvasRef.current;
    const gl = cv.getContext('webgl', { antialias: false, premultipliedAlpha: true, alpha: true });
    if (!gl) return undefined;
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog);
    gl.useProgram(prog);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    const aPos = gl.getAttribLocation(prog, 'aPos');
    const aCol = gl.getAttribLocation(prog, 'aCol');
    gl.enableVertexAttribArray(aPos);
    gl.enableVertexAttribArray(aCol);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 24, 0);
    gl.vertexAttribPointer(aCol, 4, gl.FLOAT, false, 24, 8);
    const uRes = gl.getUniformLocation(prog, 'uRes');
    const n = items.length;
    const data = new Float32Array((n + 1) * 6 * 6);
    let raf = 0;

    const frame = (now) => {
      const st = state.current;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = cv.clientWidth, h = cv.clientHeight;
      if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
      gl.viewport(0, 0, cv.width, cv.height);
      gl.uniform2f(uRes, w, h);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      let o = 0;
      const quad = (x, y, s, r, g, b, a) => {
        const X0 = Math.round(x), Y0q = Math.round(y), X1 = Math.round(x + s), Y1q = Math.round(y + s);
        for (const [px, py] of [[X0, Y0q], [X1, Y0q], [X0, Y1q], [X0, Y1q], [X1, Y0q], [X1, Y1q]]) { data.set([px, py, r, g, b, a], o); o += 6; }
      };
      const litArr = st.lit;
      for (let i = 0; i < n; i++) {
        if (!st.to[i]) continue;
        const k = Math.min(1, Math.max(0, (now - st.t0 - (i / n) * STAGGER) / DUR));
        const e = easeOut(k), f = st.from[i] || st.to[i], t = st.to[i];
        const p = (st.cur[i] = { x: f.x + (t.x - f.x) * e, y: f.y + (t.y - f.y) * e, s: f.s + (t.s - f.s) * e });
        const target = !litArr || litArr[i] ? 1 : 0.14;
        st.alpha[i] = st.alpha[i] === undefined ? target : st.alpha[i] + (target - st.alpha[i]) * 0.25;
        const [r, g, b] = colors[i];
        quad(p.x, p.y, p.s, r, g, b, st.alpha[i]);
      }
      if (st.hover >= 0 && st.cur[st.hover]) { const p = st.cur[st.hover]; const [r, g, b] = colors[st.hover]; quad(p.x - 3, p.y - 3, p.s + 6, r, g, b, 1); }
      gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, o), gl.DYNAMIC_DRAW);
      gl.drawArrays(gl.TRIANGLES, 0, o / 6);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [items, colors]);

  useEffect(() => { state.current.lit = lit; }, [lit]);

  const pick = (e) => {
    const r = canvasRef.current.getBoundingClientRect();
    const mx = e.clientX - r.left, my = e.clientY - r.top;
    const st = state.current;
    let best = -1;
    st.cur.forEach((p, i) => { if (p && mx >= p.x - 2 && mx <= p.x + p.s + 2 && my >= p.y - 2 && my <= p.y + p.s + 2) best = i; });
    st.hover = best;
    setHover(best >= 0 ? { i: best, x: mx, y: my } : null);
    return best;
  };

  const tip = hover && items[hover.i];

  return (
    <div className="morph" ref={wrapRef} style={{ height }}>
      <canvas
        ref={canvasRef}
        className="morph-canvas"
        onPointerMove={pick}
        onPointerLeave={() => { state.current.hover = -1; setHover(null); }}
        onClick={(e) => { const i = pick(e); if (i >= 0) onPick?.(items[i]); }}
        style={{ cursor: hover ? 'pointer' : 'default' }}
        role="img"
        aria-label={`${items.length} projects arranged ${VIEWS[view].toLowerCase()}`}
      />
      {axes.map((a) => (
        <span key={a.text + a.x} className={`morph-axis ${a.align}`} style={{ left: a.x, top: a.y }}>{a.text}</span>
      ))}
      {tip && (
        <div className="morph-tip" style={{ left: Math.min(hover.x + 14, size.w - 260), top: hover.y + 16 }}>
          <b>{tip.name}</b>
          {tip.desc && <span>{tip.desc}</span>}
          <em>{TYPE_NAME[tip.type]}{tip.created ? ` · ${tip.created.slice(0, 4)}` : ''}</em>
        </div>
      )}
    </div>
  );
}
