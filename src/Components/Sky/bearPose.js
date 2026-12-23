// The Great Bear's skeleton. Every body part is a rounded cone: two points and two radii.
// x is the way it faces, y is up, z is its left-right.

const lerp = (a, b, t) => a + (b - a) * t;
const HIP = [-0.56, 0.86];
const STANCE = 0.64;  // share of each step a paw spends on the ground
const STRIDE = 0.25;
export const STRIDE_LENGTH = (2 * STRIDE) / STANCE;  // ground covered per stride, so paws don't slide
export const CONES = 23;

/** Where the middle joint of a leg goes, bending towards `bend`. */
function joint([ax, ay], [bx, by], l1, l2, bend) {
  const dx = bx - ax; const dy = by - ay;
  const d = Math.min(Math.hypot(dx, dy) || 0.001, l1 + l2 - 0.002);
  const along = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const off = Math.sqrt(Math.max(0, l1 * l1 - along * along)) * bend;
  const ux = dx / d; const uy = dy / d;
  return [ax + ux * along - uy * off, Math.max(0.13, ay + uy * along + ux * off)];
}

function paw(phase, rest, gait) {
  const p = ((phase % 1) + 1) % 1;
  if (p < STANCE) return [rest + (STRIDE - (2 * STRIDE * p) / STANCE) * gait, 0.09];
  const t = (p - STANCE) / (1 - STANCE);
  const ease = t * t * (3 - 2 * t);
  return [rest + (2 * STRIDE * ease - STRIDE) * gait, 0.09 + 0.17 * Math.sin(Math.PI * t) * gait];
}

/**
 * walk counts strides and gait (0 to 1) says how much of a walk it is. rear, sit and lie each run 0 to 1.
 * yaw and pitch aim the head; at is how far along the planet it stands.
 */
export function pose({ walk, gait, rear, sit, lie, yaw, pitch, time, at }) {
  const cones = [];
  const sink = (x) => -(x * x) / 14;  // the planet curves away
  const move = (p) => [p[0] + at, p[1] + sink(p[0] + at), p[2]];
  const add = (a, b, ra, rb) => cones.push([...move(a), ra, ...move(b), rb]);

  const tilt = rear * 1.28 + sit * 0.52 - lie * 0.02;
  const c = Math.cos(tilt); const s = Math.sin(tilt);
  const breath = Math.sin(time * lerp(1.7, 1.05, lie)) * lerp(0.007, 0.016, lie);
  const bob = Math.sin(walk * Math.PI * 4) * 0.016 * gait;
  const sway = Math.sin(walk * Math.PI * 2) * 0.035 * gait;
  const hipX = HIP[0] + rear * 0.16 + sit * 0.04;
  const hipY = lerp(lerp(HIP[1], 0.42, sit), 0.41, lie) + bob - rear * 0.06;
  const body = (x, y, z = 0) => {
    const dx = x - HIP[0]; const dy = y - HIP[1];
    return [hipX + dx * c - dy * s, hipY + dx * s + dy * c, z + sway * (dx > 0.5 ? 1 : -0.6)];
  };

  add(body(-0.60, 0.86), body(0.00, 0.83), 0.365, 0.385 + breath);
  add(body(0.00, 0.85), body(0.54, 0.89), 0.38 + breath, 0.345 + breath);
  add(body(0.18, 1.07), body(0.46, 1.19), 0.18, 0.215);
  const nape = body(0.60, 1.03);
  const low = lie * 0.27 - rear * 0.06 + gait * 0.05;
  const t0 = body(1.00, 1.03);
  const throat = [t0[0] + lie * 0.05, t0[1] - low, t0[2]];
  add(nape, throat, 0.285, 0.205);
  add(body(-0.93, 0.98), body(-1.01, 0.90), 0.07, 0.05);

  // The head aims in world space, so it stays level however the body tilts.
  const cy = Math.cos(yaw); const sy = Math.sin(yaw); const cp = Math.cos(pitch); const sp = Math.sin(pitch);
  const root = [throat[0] + 0.07 * cy, throat[1] + 0.02, throat[2] + 0.07 * sy];
  const head = (f, u, l) => {
    const x = f * cp - u * sp; const y = f * sp + u * cp;
    return [root[0] + x * cy - l * sy, root[1] + y, root[2] + x * sy + l * cy];
  };
  add(head(0.00, 0.03, 0), head(0.11, 0.035, 0), 0.205, 0.165);           // skull and brow
  add(head(0.17, -0.035, 0), head(0.42, -0.065, 0), 0.112, 0.070);        // muzzle
  add(head(0.04, -0.065, -0.095), head(0.04, -0.065, 0.095), 0.125, 0.125); // cheeks
  add(head(0.15, -0.105, 0), head(0.34, -0.125, 0), 0.075, 0.045);        // jaw
  add(head(-0.04, 0.185, 0.145), head(-0.05, 0.225, 0.16), 0.056, 0.048);
  add(head(-0.04, 0.185, -0.145), head(-0.05, 0.225, -0.16), 0.056, 0.048);

  // Bears walk hind-left, front-left, hind-right, front-right.
  [[1, 0], [-1, 0.5]].forEach(([side, offset]) => {
    const spread = lerp(0.21, 0.30, Math.max(sit, lie * 0.9));
    const hip = body(-0.60, 0.80, side * 0.19);
    const h = paw(walk + offset, -0.56 - side * 0.05 * (1 - gait), gait);
    const hf = [lerp(lerp(lerp(h[0], -0.42, rear), -0.02, sit), -0.20, lie), lerp(h[1], 0.09, Math.max(rear, sit, lie))];
    const knee = joint(hip, hf, 0.42, 0.42, 1);
    add(hip, [knee[0], knee[1], side * (spread + 0.02)], 0.24, 0.165);
    add([knee[0], knee[1], side * (spread + 0.02)], [hf[0], hf[1], side * spread], 0.15, 0.10);
    add([hf[0] - 0.02, hf[1] - 0.01, side * spread], [hf[0] + 0.15, hf[1] - 0.025, side * (spread + 0.01)], 0.095, 0.072);

    const sh = body(0.52, 0.84, side * 0.20);
    const f = paw(walk + offset - 0.25, 0.55 + side * 0.06 * (1 - gait), gait);
    const wave = Math.sin(time * 1.3 + side) * 0.03;
    let fx = lerp(f[0], sh[0] + 0.46, rear); let fy = lerp(f[1], sh[1] - 0.20 + wave + side * 0.05, rear);
    fx = lerp(lerp(fx, sh[0] + 0.02 + side * 0.03, sit), 1.02, lie); fy = lerp(fy, 0.09, Math.max(sit, lie));
    const elbow = joint(sh, [fx, fy], 0.42, 0.43, -1);
    const splay = side * (0.23 + rear * 0.06);
    add(sh, [elbow[0], elbow[1], splay], 0.215, 0.135);
    add([elbow[0], elbow[1], splay], [fx, fy, side * 0.205], 0.13, 0.095);
    const droop = rear * 0.10;
    add([fx - 0.02, fy - 0.01, side * 0.205], [fx + 0.15 - droop, fy - 0.025 - droop, side * 0.21], 0.092, 0.075);
  });

  // The Big Dipper: its bowl sits on the bear's flank and its handle is the long tail of the constellation.
  const dipper = [
    body(0.36, 1.20, 0), body(0.30, 0.78, 0), body(-0.34, 0.74, 0), body(-0.46, 1.10, 0),
    body(-0.95, 1.20, 0), body(-1.30, 1.27, 0), body(-1.72, 1.12, 0),
  ].map(move);
  const eye = (l) => move(head(0.225, 0.088, l));
  // Which way each eye points, to hide its glint when it's on the far side.
  const facing = (l) => { const a = head(0.225, 0.088, l); const b = head(0.10, 0.03, 0); const v = a.map((n, i) => n - b[i]); const len = Math.hypot(...v); return v.map((n) => n / len); };
  return {
    cones, dipper,
    eyes: [eye(0.105), eye(-0.105)], facing: [facing(0.105), facing(-0.105)],
    nose: move(head(0.492, -0.045, 0)), ahead: [cp * cy, sp, cp * sy], head: move(root), chin: move(head(0.1, 0, 0)), spine: [c, s, 0], mid: move(body(0, 0.86)),
  };
}
