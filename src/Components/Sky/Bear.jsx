import React, { useEffect, useRef } from 'react';
import { CONES, STRIDE_LENGTH, pose } from './bearPose';
import { MARCH, STROKES, VERT } from './bearShaders';
import { clock, covered } from './clock';
import { place } from './layout';
import { readSky, setSky } from './skyStore';

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const smooth = (t) => t * t * (3 - 2 * t);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const DIST = 6.5;
const ENTER = -1.8;  // where it walks in from

/** Compiles off the main thread where the browser can, so the page never stutters for it. */
async function program(gl, frag) {
  const pr = gl.createProgram();
  const shaders = [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, frag]].map(([type, src]) => {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src); gl.compileShader(sh); gl.attachShader(pr, sh);
    return sh;
  });
  gl.bindAttribLocation(pr, 0, 'p');
  gl.linkProgram(pr);
  const ext = gl.getExtension('KHR_parallel_shader_compile');
  while (ext && !gl.isContextLost() && !gl.getProgramParameter(pr, ext.COMPLETION_STATUS_KHR)) await new Promise((r) => setTimeout(r, 16));
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(shaders.map((sh) => gl.getShaderInfoLog(sh)).join('\n'));
  const at = {};
  return { pr, u: (name) => (name in at ? at[name] : (at[name] = gl.getUniformLocation(pr, name))) };
}
const rgb = (css) => (css.match(/[\d.]+/g) || [0, 0, 0]).slice(0, 3).map((n) => n / 255);

/**
 * Ursa Major. It never moves without a reason: it walks in and finds its star, walks when you scroll,
 * sits down to look at whatever you're looking at, and goes to sleep at the bottom of the page.
 */
export default function Bear() {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    const gl = el.getContext('webgl2', { alpha: true, antialias: false, premultipliedAlpha: true, powerPreference: 'low-power' });
    if (!gl) return undefined;  // the sky still works without it
    let march; let strokes; let gone = false;

    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const tex = gl.createTexture(); const fbo = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER].forEach((k) => gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST));
    [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach((k) => gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE));

    const A = new Float32Array(CONES * 4); const B = new Float32Array(CONES * 4);
    let L; let cols; let rows; let dpr; let colours;
    const now0 = performance.now();
    const top = window.scrollY < 80;
    let at = window.matchMedia('(prefers-reduced-motion: reduce)').matches || !top || !place().home() ? 0 : ENTER;
    let walk = 0.12; let gait = at ? 1 : 0; let time = 0; let glow = 0;
    let rear = 0; let sit = 0; let lie = 0; let upUntil = 0; let upright = true; let detail = 0; let slow = 0; let frames = 0;
    let yaw = -0.4; let pitch = -0.05; let turn = null;
    let scroll = window.scrollY; let pace = 0; let movedAt = now0; let starUntil = 0; let nextStar = Infinity;
    let blinkAt = now0 + 3000;
    let mouse = null; let mouseAt = -1e9; let headAt = [0, 0];
    let lastDraw = now0;

    const paint = () => {
      const css = getComputedStyle(el);
      colours = { ink: rgb(css.color), blue: rgb(css.outlineColor), bg: rgb(css.caretColor), light: document.documentElement.dataset.theme === 'light' };
    };
    const size = () => {
      L = place(); L.cell *= 1 + detail * 0.22; dpr = Math.min(window.devicePixelRatio || 1, [2, 1.5, 1][detail]);
      el.width = L.W * dpr; el.height = L.H * dpr;
      cols = Math.ceil(L.W / L.cell); rows = Math.ceil(L.H / L.cell);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, cols, rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    };

    const draw = (now, dt) => {
      const to = (v, goal, rate) => v + (goal - v) * (1 - Math.exp(-dt * rate));
      const y = window.scrollY;
      const page = document.documentElement.scrollHeight - L.H;
      const down = L.home() ? clamp(y / (L.H * 0.8), 0, 1) : 1;
      const atEnd = page > L.H && page - y < 90;
      const moved = Math.abs(y - scroll); scroll = y;
      if (moved > 0.5) movedAt = now;
      const quiet = now - movedAt;
      time += dt;

      // Legs. Scrolling sets the pace; so does walking in.
      const entering = at < 0;
      const wantsUp = !entering && (now < upUntil || (upright && L.home() && y < L.H * 0.12));
      pace = to(pace, entering ? 1.05 : clamp((moved / Math.max(dt, 0.008)) * 0.0016, 0, 1.25), moved || entering ? 7 : 3.2);
      const wantsWalk = entering || (!wantsUp && !atEnd && pace > 0.05);
      const settled = 1 - Math.max(sit, lie, rear);
      gait = to(gait, wantsWalk ? clamp(pace * 1.6, 0.35, 1) : 0, wantsWalk ? 8 : 4);
      const rate = Math.max(wantsWalk ? pace : 0, gait > 0.04 ? gait * 0.5 : 0) * settled;
      walk += rate * dt;
      if (entering) {
        at = Math.min(0, at + rate * STRIDE_LENGTH * dt);
        if (at > -0.02) { at = 0; movedAt = now; nextStar = now + 16000; }
      }
      // Rest. It sits once you've stopped to read, and sleeps when there's no more page.
      const reading = down > 0.6 && quiet > 900 && !entering;
      const bedtime = atEnd && !wantsUp && !entering && quiet > 500;
      rear = to(rear, wantsUp ? 1 : 0, wantsUp ? 1.9 : 3.4);
      if (wantsUp && !readSky().open) setSky({ open: true });
      lie = to(lie, bedtime ? 1 : 0, atEnd ? 1.3 : 3.5);
      sit = to(sit, reading && !atEnd && !wantsUp ? 1 : 0, reading ? 1.9 : 5);
      glow = to(glow, wantsUp || now < starUntil ? 1 : 0.42, 1.4);

      const goalTurn = -1.02 + smooth(down) * 0.34;
      turn = turn === null ? goalTurn : to(turn, goalTurn, 4);

      const ppu = L.ppu * (1 - 0.35 * smooth(rear)) * (1 - 0.16 * smooth(down));
      const lift = 0.17;
      const cam = [Math.cos(turn) * Math.cos(lift), Math.sin(lift), Math.sin(turn) * Math.cos(lift)];
      const fw = cam.map((v) => -v);
      const rt = [Math.sin(turn), 0, -Math.cos(turn)];
      const up = [rt[1] * fw[2] - rt[2] * fw[1], rt[2] * fw[0] - rt[0] * fw[2], rt[0] * fw[1] - rt[1] * fw[0]];
      const ro = cam.map((v) => v * DIST);
      const ax = L.bx + (L.sideX - L.bx) * smooth(down);
      const project = (p) => {
        const d = p.map((v, i) => v - ro[i]);
        const z = DIST / dot(d, fw);
        return [ax + dot(d, rt) * z * ppu, L.by - dot(d, up) * z * ppu];
      };

      // Eyes. Your pointer wins, then the project you're on, then its star.
      const lookAt = ([x, py]) => [
        clamp(turn - clamp((x - headAt[0]) / (L.W * 0.34), -1.2, 1.2), -1.15, 1.15),
        clamp((headAt[1] - py) / (L.H * 0.85), -0.45, 0.55),
      ];
      const { look } = readSky();
      if (now > nextStar) { starUntil = now + 2600; nextStar = now + 15000; }
      let want;
      if (wantsUp) want = mouse && now - mouseAt < 2500 ? lookAt(mouse).map((v, i) => (i ? Math.max(v, -0.15) : v * 0.8)) : [turn * 0.25 + Math.sin(time * 0.4) * 0.12, 0.40 + Math.sin(time * 0.55) * 0.04];
      else if (bedtime) want = [-0.22, -0.16];
      else if (entering) want = [Math.sin(time * 1.1) * 0.12, -0.08];
      else if (now < starUntil) want = [clamp(turn * 0.35, -1, 1), 0.52];
      else if (mouse && now - mouseAt < 3500) want = lookAt(mouse);
      else if (look && down > 0.3) want = lookAt(look);
      else if (wantsWalk) want = [Math.sin(time * 0.6) * 0.2, -0.10];
      else want = [turn * (0.55 + 0.35 * Math.sin(time * 0.35)), -0.03 + Math.sin(time * 0.5) * 0.05];
      yaw = to(yaw, want[0], 3); pitch = to(pitch, want[1], 3);

      if (now > blinkAt + 190) blinkAt = now + 2200 + Math.random() * 3800;
      const shut = now > blinkAt ? Math.sin(Math.min(1, (now - blinkAt) / 190) * Math.PI) : 0;
      const awake = clamp(1 - Math.max(shut, smooth(lie) * 1.05), 0, 1);

      const p = pose({ walk, gait, rear: smooth(rear), sit: smooth(sit), lie: smooth(lie), yaw, pitch: pitch + Math.sin(walk * Math.PI * 4) * 0.03 * gait, time, at });
      p.cones.forEach((c, i) => { A.set(c.slice(0, 4), i * 4); B.set(c.slice(4, 8), i * 4); });
      headAt = project(p.head);
      const mid = project(p.mid);
      setSky({ bear: [mid[0], mid[1], ppu * (0.55 + 0.75 * Math.abs(Math.sin(turn))), ppu * (0.72 + rear * 0.5)] }, true);

      // The pole star is the light.
      const star = [L.px - ax, L.by - L.py].map((v) => v / ppu);
      const sun = [0, 1, 2].map((i) => rt[i] * star[0] + up[i] * star[1] + cam[i] * 0.35);
      const len = Math.hypot(...sun);

      const set = (prog, values) => Object.entries(values).forEach(([k, v]) => gl.uniform1f(prog.u(k), v));
      gl.disable(gl.BLEND);
      gl.useProgram(march.pr);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.viewport(0, 0, cols, rows);
      gl.uniform4fv(march.u('A'), A); gl.uniform4fv(march.u('B'), B);
      gl.uniform3fv(march.u('eyes'), p.eyes.flat());
      Object.entries({ nose: p.nose, skull: p.chin, spine: p.spine, mid: p.mid, ro, fw, rt, up, sun: sun.map((v) => v / len) })
        .forEach(([k, v]) => gl.uniform3fv(march.u(k), v));
      gl.uniform2f(march.u('anchor'), ax, L.by);
      set(march, { cell: L.cell, H: L.H, ppu, dist: DIST, travel: walk * STRIDE_LENGTH - at, fade: L.fade, time });
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      gl.useProgram(strokes.pr);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, el.width, el.height);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      set(strokes, { cell: L.cell, H: L.H, dpr, invert: colours.light ? 1 : 0, glow: glow * (1 - lie * 0.5), ppu, awake });
      gl.uniform3fv(strokes.u('ink'), colours.ink); gl.uniform3fv(strokes.u('bg'), colours.bg); gl.uniform3fv(strokes.u('blue'), colours.blue);
      gl.uniform2fv(strokes.u('dip'), p.dipper.flatMap(project));
      const seen = (dir) => smooth(clamp((dot(dir, cam) - 0.08) / 0.25, 0, 1));
      gl.uniform3fv(strokes.u('eye'), p.eyes.flatMap((e, i) => [...project(e), seen(p.facing[i])]));
      gl.uniform3fv(strokes.u('snout'), [...project(p.nose), smooth(clamp((dot(p.ahead, cam) + 0.35) / 0.3, 0, 1))]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    const step = (now, dt) => {
      if (!march) return true;  // still compiling
      // If this machine can't keep up, draw a little coarser until it can.
      const gap = now - lastDraw; lastDraw = now;
      if (gap < 200 && moving) { slow += gap > 26 ? 1 : 0; frames += 1; }
      if (frames >= 45) { if (slow > 24 && detail < 2) { detail += 1; size(); } frames = 0; slow = 0; }
      draw(now, dt);
      moving = at < 0 || gait > 0.05 || pace > 0.05 || now - movedAt < 1200 || now - mouseAt < 1500
        || Math.abs(rear - Math.round(rear)) > 0.01 || Math.abs(sit - Math.round(sit)) > 0.01 || Math.abs(lie - Math.round(lie)) > 0.01 || now > blinkAt;
      return moving;
    };
    let moving = true;
    const time0 = clock(step, () => !march || covered());

    const onMove = (e) => { if (e.pointerType !== 'touch') { mouse = [e.clientX, e.clientY]; mouseAt = performance.now(); } };
    const onRear = () => {
      at = 0; time0.wake();
      if (L.home() && window.scrollY < L.H * 0.12) { upright = !upright; setSky({ open: upright }); }
      else upUntil = performance.now() + 4200;
    };
    const onSize = () => { size(); time0.wake(); };
    const onScroll = () => { time0.wake(); };
    const theme = new MutationObserver(() => { paint(); time0.wake(); });
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

    size(); paint();
    Promise.all([program(gl, MARCH), program(gl, STROKES)]).then(([a, b]) => {
      if (gone) return;
      march = a; strokes = b; el.classList.add('ready'); time0.start();
    }).catch((err) => console.error(err));
    window.addEventListener('resize', onSize);
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('bear-rear', onRear);
    return () => {
      gone = true; time0.stop(); theme.disconnect(); setSky({ bear: null }, true);
      window.removeEventListener('resize', onSize);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('bear-rear', onRear);
    };
  }, []);

  return <canvas ref={ref} className="sky bear" aria-hidden="true" />;
}
