// The Great Bear's skeleton. Every body part is a rounded cone: two points and two radii.
// x is the way it faces, y is up, z is its left-right.

const lerp = (a, b, t) => a + (b - a) * t;
const HIP = [-0.56, 0.86];
const STANCE = 0.64;  // share of each step a paw spends on the ground
const STRIDE = 0.25;
export const STEP_RATE = 0.42;                                    // strides a second
export const GROUND_SPEED = ((2 * STRIDE) / STANCE) * STEP_RATE;  // so paws don't slide

/** Where the middle joint of a leg goes, bending towards `bend`. */
function joint([ax, ay], [bx, by], l1, l2, bend) {
  const dx = bx - ax; const dy = by - ay;
  const d = Math.min(Math.hypot(dx, dy) || 0.001, l1 + l2 - 0.002);
  const along = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const off = Math.sqrt(Math.max(0, l1 * l1 - along * along)) * bend;
  const ux = dx / d; const uy = dy / d;
  return [ax + ux * along - uy * off, ay + uy * along + ux * off];
}

function paw(phase, rest) {
  const p = ((phase % 1) + 1) % 1;
  if (p < STANCE) return [rest + STRIDE - (2 * STRIDE * p) / STANCE, 0.09, 0];
  const t = (p - STANCE) / (1 - STANCE);
  const ease = t * t * (3 - 2 * t);
  return [rest - STRIDE + 2 * STRIDE * ease, 0.09 + 0.17 * Math.sin(Math.PI * t), Math.sin(Math.PI * t)];
}

/** `walk` counts strides, `rear` runs 0 to 1 as it stands up, yaw and pitch aim the head. */
export function pose({ walk, rear, yaw, pitch, time }) {
  const cones = [];
  const add = (a, b, ra, rb) => cones.push([...a, ra, ...b, rb]);
  const tilt = rear * 1.28;
  const c = Math.cos(tilt); const s = Math.sin(tilt);
  const bob = Math.sin(walk * Math.PI * 4) * 0.014 * (1 - rear) + Math.sin(time * 1.6) * 0.006;
  const sway = Math.sin(walk * Math.PI * 2) * 0.03 * (1 - rear);
  const hipX = HIP[0] + rear * 0.16; const hipY = HIP[1] + bob - rear * 0.06;
  const body = (x, y, z = 0) => {
    const dx = x - HIP[0]; const dy = y - HIP[1];
    return [hipX + dx * c - dy * s, hipY + dx * s + dy * c, z + sway * (dx > 0.5 ? 1 : -0.6)];
  };

  add(body(-0.60, 0.86), body(0.02, 0.84), 0.37, 0.40);   // rump to belly
  add(body(0.02, 0.86), body(0.56, 0.90), 0.39, 0.36);    // belly to chest
  add(body(0.22, 1.08), body(0.50, 1.17), 0.19, 0.22);    // shoulder hump
  const nape = body(0.62, 1.04); const throat = body(1.02, 1.08);
  add(nape, throat, 0.30, 0.22);
  add(body(-0.94, 0.98), body(-1.02, 0.92), 0.07, 0.05);  // tail

  // The head aims in world space, so it stays level however the body tilts.
  const cy = Math.cos(yaw); const sy = Math.sin(yaw); const cp = Math.cos(pitch); const sp = Math.sin(pitch);
  const root = [throat[0] + 0.06 * cy, throat[1] + 0.03, throat[2] + 0.06 * sy];
  const head = (f, u, l) => {
    const x = f * cp - u * sp; const y = f * sp + u * cp;
    return [root[0] + x * cy - l * sy, root[1] + y, root[2] + x * sy + l * cy];
  };
  add(head(0.00, 0.03, 0), head(0.10, 0.02, 0), 0.215, 0.185);
  add(head(0.14, -0.035, 0), head(0.37, -0.065, 0), 0.125, 0.082);
  add(head(0.05, -0.07, -0.09), head(0.05, -0.07, 0.09), 0.13, 0.13);
  add(head(-0.03, 0.20, 0.155), head(-0.035, 0.235, 0.17), 0.062, 0.055);
  add(head(-0.03, 0.20, -0.155), head(-0.035, 0.235, -0.17), 0.062, 0.055);

  // Bears walk hind-left, front-left, hind-right, front-right.
  [[1, 0], [-1, 0.5]].forEach(([side, offset]) => {
    const hip = body(-0.60, 0.80, side * 0.19);
    const h = paw(walk + offset, -0.56);
    const hf = [lerp(h[0], -0.42, rear), lerp(h[1], 0.09, rear)];
    const knee = joint(hip, hf, 0.42, 0.42, 1);
    add(hip, [knee[0], knee[1], side * 0.23], 0.245, 0.165);
    add([knee[0], knee[1], side * 0.23], [hf[0], hf[1], side * 0.21], 0.155, 0.10);
    add([hf[0] - 0.02, hf[1] - 0.01, side * 0.21], [hf[0] + 0.14, hf[1] - 0.025, side * 0.215], 0.095, 0.075);

    const sh = body(0.52, 0.84, side * 0.20);
    const f = paw(walk + offset - 0.25, 0.55);
    const wave = Math.sin(time * 1.3 + side) * 0.03;
    const ff = [lerp(f[0], sh[0] + 0.46, rear), lerp(f[1], sh[1] - 0.20 + wave + side * 0.05, rear)];
    const elbow = joint(sh, ff, 0.40, 0.42, -1);
    const splay = side * (0.23 + rear * 0.06);
    add(sh, [elbow[0], elbow[1], splay], 0.215, 0.135);
    add([elbow[0], elbow[1], splay], [ff[0], ff[1], side * 0.21], 0.13, 0.095);
    const droop = rear * 0.10;
    add([ff[0] - 0.02, ff[1] - 0.01, side * 0.21], [ff[0] + 0.14 - droop, ff[1] - 0.025 - droop, side * 0.215], 0.092, 0.078);
  });

  // The Big Dipper: its bowl sits on the bear's flank and its handle is the long tail of the constellation.
  const dipper = [
    body(0.36, 1.20, 0), body(0.30, 0.78, 0), body(-0.34, 0.74, 0), body(-0.46, 1.10, 0),
    body(-0.95, 1.20, 0), body(-1.30, 1.27, 0), body(-1.72, 1.12, 0),
  ];
  return { cones, dipper, eyes: [head(0.232, 0.092, 0.118), head(0.232, 0.092, -0.118)], nose: head(0.445, -0.045, 0), head: root };
}
export const CONES = 5 + 5 + 12;
