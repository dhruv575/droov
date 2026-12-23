import React, { useEffect, useRef } from 'react';
import { CONES, GROUND_SPEED, STEP_RATE, pose } from './bearPose';
import { DOTS, MARCH, VERT } from './bearShaders';
import { place } from './layout';
import { setSky } from './skyStore';

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const DIST = 6.5;

function program(gl, frag) {
  const pr = gl.createProgram();
  [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, frag]].forEach(([type, src]) => {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src); gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh));
    gl.attachShader(pr, sh);
  });
  gl.bindAttribLocation(pr, 0, 'p');
  gl.linkProgram(pr);
  const at = {};
  return { pr, u: (name) => (name in at ? at[name] : (at[name] = gl.getUniformLocation(pr, name))) };
}
const rgb = (css) => (css.match(/[\d.]+/g) || [0, 0, 0]).slice(0, 3).map((n) => n / 255);

/** Ursa Major, on its walk around the pole star. */
export default function Bear() {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    const gl = el.getContext('webgl2', { alpha: true, antialias: false, premultipliedAlpha: true });
    if (!gl) return undefined;  // the sky still works without it
    let march; let dots;
    try { march = program(gl, MARCH); dots = program(gl, DOTS); } catch (err) { console.error(err); return undefined; }

    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const tex = gl.createTexture(); const fbo = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER].forEach((k) => gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST));
    [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach((k) => gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE));

    const still = window.matchMedia('(prefers-reduced-motion: reduce)');
    const A = new Float32Array(CONES * 4); const B = new Float32Array(CONES * 4);
    let L; let cols; let rows; let dpr; let colours;
    let walk = 0.12; let time = 0; let rear = 0; let upUntil = 0; let speed = 1;
    let yaw = -0.7; let pitch = -0.05; let turn = null; let glow = 0;
    let mouse = null; let mouseAt = -1e9; let headAt = [0, 0];
    let last = performance.now(); let raf = 0;

    const paint = () => {
      const css = getComputedStyle(el);
      colours = { ink: rgb(css.color), blue: rgb(css.outlineColor), bg: rgb(css.caretColor), light: document.documentElement.dataset.theme === 'light' };
    };
    const size = () => {
      L = place(); dpr = Math.min(window.devicePixelRatio || 1, 2);
      el.width = L.W * dpr; el.height = L.H * dpr;
      cols = Math.ceil(L.W / L.cell); rows = Math.ceil(L.H / L.cell);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, cols, rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    };

    const draw = (now, dt) => {
      const y = window.scrollY;
      const page = document.documentElement.scrollHeight - L.H;
      const down = L.home() ? clamp(y / (L.H * 0.85), 0, 1) : 1;
      const deep = clamp((y - L.H * 0.85) / Math.max(1, page - L.H * 0.85), 0, 1);
      const ease = (t) => t * t * (3 - 2 * t);

      // Side-on in the hero, then it swings round to face you, then on past.
      const goal = -1.02 + ease(down) * 0.86 + deep * 1.15;
      turn = turn === null ? goal : turn + (goal - turn) * (1 - Math.exp(-dt * 5));
      const wantsUp = now < upUntil || (page > L.H && page - y < 60) ? 1 : 0;
      rear += (wantsUp - rear) * (1 - Math.exp(-dt * 2.6));
      speed += ((wantsUp ? 0 : 1) - speed) * (1 - Math.exp(-dt * 6));
      walk += STEP_RATE * speed * dt; time += dt;
      glow += (1 - glow) * (1 - Math.exp(-dt * 0.9));

      const ppu = L.ppu * (1 - 0.37 * ease(rear));
      const lift = 0.17;
      const cam = [Math.cos(turn) * Math.cos(lift), Math.sin(lift), Math.sin(turn) * Math.cos(lift)];
      const fw = cam.map((v) => -v);
      const rt = [Math.sin(turn), 0, -Math.cos(turn)];
      const up = [rt[1] * fw[2] - rt[2] * fw[1], rt[2] * fw[0] - rt[0] * fw[2], rt[0] * fw[1] - rt[1] * fw[0]];
      const ro = cam.map((v) => v * DIST);
      const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
      const ax = L.home() ? L.bx + (L.sideX - L.bx) * ease(down) : L.sideX;
      const project = (p) => {
        const d = p.map((v, i) => v - ro[i]);
        const z = DIST / dot(d, fw);
        return [ax + dot(d, rt) * z * ppu, L.by - dot(d, up) * z * ppu];
      };

      // It watches the pointer, and looks around on its own once the pointer goes quiet.
      let wantYaw; let wantPitch;
      if (mouse && now - mouseAt < 4000) {
        wantYaw = clamp(turn - clamp((mouse[0] - headAt[0]) / (L.W * 0.32), -1.2, 1.2), -1.15, 1.15);
        wantPitch = clamp((headAt[1] - mouse[1]) / (L.H * 0.9), -0.45, 0.55);
      } else {
        wantYaw = Math.sin(time * 0.33) * 0.35 + (Math.sin(time * 0.21) > 0.55 ? clamp(turn, -1, 1) : 0);
        wantPitch = -0.06 + Math.sin(time * 0.5) * 0.09;
      }
      if (wantsUp) { wantPitch = 0.42; wantYaw *= 0.35; }
      yaw += (wantYaw - yaw) * (1 - Math.exp(-dt * 3.2)); pitch += (wantPitch - pitch) * (1 - Math.exp(-dt * 3.2));

      const p = pose({ walk, rear: ease(rear), yaw, pitch: pitch + Math.sin(walk * Math.PI * 4) * 0.02 * speed, time });
      p.cones.forEach((c, i) => { A.set(c.slice(0, 4), i * 4); B.set(c.slice(4, 8), i * 4); });
      headAt = project(p.head);
      const mid = project([0, 0.8 + rear * 0.5, 0]);
      setSkyBear([mid[0], mid[1], ppu * (0.55 + 0.75 * Math.abs(Math.sin(turn))), ppu * (0.72 + rear * 0.5)]);

      // The pole star is the light.
      const star = [L.px - ax, L.by - L.py].map((v) => v / ppu);
      const sun = [0, 1, 2].map((i) => rt[i] * star[0] + up[i] * star[1] + cam[i] * 0.35);
      const len = Math.hypot(...sun);

      gl.disable(gl.BLEND);
      gl.useProgram(march.pr);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.viewport(0, 0, cols, rows);
      gl.uniform4fv(march.u('A'), A); gl.uniform4fv(march.u('B'), B);
      gl.uniform3fv(march.u('eyes'), p.eyes.flat()); gl.uniform3fv(march.u('nose'), p.nose);
      gl.uniform3fv(march.u('ro'), ro); gl.uniform3fv(march.u('fw'), fw); gl.uniform3fv(march.u('rt'), rt); gl.uniform3fv(march.u('up'), up);
      gl.uniform3fv(march.u('sun'), sun.map((v) => v / len));
      gl.uniform2f(march.u('anchor'), ax, L.by);
      Object.entries({ cell: L.cell, H: L.H, ppu, dist: DIST, travel: (walk / STEP_RATE) * GROUND_SPEED, rear, fade: L.fade }).forEach(([k, v]) => gl.uniform1f(march.u(k), v));
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      gl.useProgram(dots.pr);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, el.width, el.height);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      Object.entries({ cell: L.cell, H: L.H, dpr, invert: colours.light ? 1 : 0, glow: glow * clamp((Math.abs(Math.sin(turn)) - 0.35) / 0.35, 0, 1) }).forEach(([k, v]) => gl.uniform1f(dots.u(k), v));
      gl.uniform3fv(dots.u('ink'), colours.ink); gl.uniform3fv(dots.u('bg'), colours.bg); gl.uniform3fv(dots.u('blue'), colours.blue);
      gl.uniform2fv(dots.u('dip'), p.dipper.flatMap(project));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    const setSkyBear = (bear) => setSky({ bear }, true);

    const frame = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      draw(now, dt);
      raf = requestAnimationFrame(frame);
    };
    const settle = () => { glow = 1; draw(performance.now(), 10); };
    const start = () => {
      cancelAnimationFrame(raf);
      if (still.matches) settle();
      else if (!document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); }
    };
    const onMove = (e) => { if (e.pointerType !== 'touch') { mouse = [e.clientX, e.clientY]; mouseAt = performance.now(); } };
    const onRear = () => { upUntil = performance.now() + 4200; };
    const onSize = () => { size(); if (still.matches) settle(); };
    const onScroll = () => { if (still.matches) settle(); };
    const theme = new MutationObserver(() => { paint(); if (still.matches) settle(); });
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

    size(); paint(); start();
    window.addEventListener('resize', onSize);
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('bear-rear', onRear);
    document.addEventListener('visibilitychange', start);
    still.addEventListener('change', start);
    return () => {
      cancelAnimationFrame(raf); theme.disconnect(); setSky({ bear: null }, true);
      window.removeEventListener('resize', onSize);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('bear-rear', onRear);
      document.removeEventListener('visibilitychange', start);
      still.removeEventListener('change', start);
    };
  }, []);

  return <canvas ref={ref} className="sky bear" aria-hidden="true" />;
}
