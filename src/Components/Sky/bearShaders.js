import { CONES } from './bearPose';

export const VERT = `#version 300 es
in vec2 p; void main() { gl_Position = vec4(p, 0., 1.); }`;

// Pass one: ray-march the bear at one pixel per dot. r = light, g = what was hit.
export const MARCH = `#version 300 es
precision highp float;
out vec4 o;
uniform vec4 A[${CONES}]; uniform vec4 B[${CONES}];
uniform vec3 eyes[2]; uniform vec3 nose;
uniform vec3 ro, fw, rt, up, sun;
uniform vec2 anchor; uniform float cell, H, ppu, dist, travel, rear, fade;

float hash(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x) {
  vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float cone(vec3 p, vec3 a, vec3 b, float r1, float r2) {
  vec3 ba = b - a, pa = p - a;
  float t = clamp(dot(pa, ba) / dot(ba, ba), 0., 1.);
  return length(pa - ba * t) - mix(r1, r2, t);
}
float smin(float a, float b, float k) { float h = max(k - abs(a - b), 0.) / k; return min(a, b) - h * h * k * .25; }
float bear(vec3 p) {
  float d = 1e3;
  for (int i = 0; i < ${CONES}; i++) {
    float k = i < 4 ? .22 : i < 5 ? .06 : i < 8 ? .10 : i < 10 ? .035 : .10;
    d = smin(d, cone(p, A[i].xyz, B[i].xyz, A[i].w, B[i].w), k);
  }
  return d;
}
float fur(vec3 p) { return noise(p * vec3(16., 9., 16.)) * .6 + noise(p * vec3(38., 20., 38.)) * .4; }
float map(vec3 p) { float d = bear(p); return d < .08 ? d - (fur(p) - .5) * .035 : d; }
vec3 normal(vec3 p) {
  vec2 e = vec2(.008, 0.);
  return normalize(vec3(map(p + e.xyy) - map(p - e.xyy), map(p + e.yxy) - map(p - e.yxy), map(p + e.yyx) - map(p - e.yyx)));
}
const float R = 7.;

void main() {
  vec2 px = vec2(gl_FragCoord.x * cell, H - gl_FragCoord.y * cell);
  vec2 uv = vec2(px.x - anchor.x, anchor.y - px.y) / ppu;
  vec3 rd = normalize(fw * dist + rt * uv.x + up * uv.y);
  o = vec4(0.);

  float t = -1.;
  vec3 mid = vec3(-.02, .85 + rear * .35, 0.); vec3 oc = ro - mid;
  float b = dot(oc, rd), h = b * b - dot(oc, oc) + 3.6;
  if (h > 0.) {
    float s = -b - sqrt(h), end = -b + sqrt(h);
    for (int i = 0; i < 72; i++) {
      float d = map(ro + rd * s);
      if (d < .004) { t = s; break; }
      s += d * .85; if (s > end) break;
    }
  }
  if (t > 0.) {
    vec3 p = ro + rd * t, n = normal(p);
    float key = max(dot(n, sun), 0.);
    float rim = pow(1. - max(dot(n, -rd), 0.), 2.6);
    float open = clamp(bear(p + n * .16) / .16, 0., 1.);
    float side = max(dot(n, normalize(rt * -.7 - fw * .5 + up * .25)), 0.);
    float l = .05 + key * .62 + side * .30 + rim * .55 * (.35 + .65 * max(n.y + .4, 0.));
    float face = smoothstep(.62, .2, length(p - nose));
    l += face * (.10 + .34 * max(dot(n, normalize(-fw + up * .7)), 0.));
    l *= .30 + .70 * open;
    l *= .62 + .76 * fur(p);
    l *= mix(.5, 1., smoothstep(0., .5, p.y));
    for (int i = 0; i < 2; i++) l *= smoothstep(.021, .040, length(p - eyes[i]));
    l *= smoothstep(.034, .062, length(p - nose));
    o = vec4(clamp(l, .035, 1.), 1., 0., 1.);
    return;
  }

  // The ground: the top of a small planet, rolling under its feet.
  vec3 gc = ro - vec3(0., -R, 0.);
  float gb = dot(gc, rd), gh = gb * gb - dot(gc, gc) + R * R;
  if (gh > 0.) {
    float s = -gb - sqrt(gh);
    vec3 p = ro + rd * s, n = (p + vec3(0., R, 0.)) / R;
    vec3 q = vec3(atan(n.x, n.y) * R + travel, 0., p.z);
    float bump = noise(q * 2.2) * .6 + noise(q * 7.) * .4;
    float shade = 1.;
    for (float k = 1.; k < 6.; k++) shade = min(shade, .15 + bear(p + sun * k * .16) * 3.);
    float edge = pow(1. - max(dot(n, -rd), 0.), 5.);
    float fall = exp(-dot(p.xz, p.xz) * .16);
    float l = (.05 + .42 * bump * bump) * fall * clamp(shade, 0., 1.) + edge * .28 * exp(-p.x * p.x * .03 - p.z * p.z * .02);
    l *= 1. - smoothstep(fade * .25, fade, px.y - anchor.y);
    o = vec4(l, .5, 0., 1.);
  }
}`;

// Pass two: turn each of those pixels into a dot, then lay the Big Dipper on top.
export const DOTS = `#version 300 es
precision highp float;
out vec4 o;
uniform sampler2D img; uniform float cell, dpr, H, invert, glow; uniform vec3 ink, bg, blue; uniform vec2 dip[7];
float seg(vec2 p, vec2 a, vec2 b, out float along) {
  vec2 ba = b - a, pa = p - a; float t = clamp(dot(pa, ba) / dot(ba, ba), 0., 1.);
  along = t * length(ba); return length(pa - ba * t);
}
void main() {
  vec2 g = gl_FragCoord.xy / dpr;
  vec4 s = texelFetch(img, ivec2(g / cell), 0);
  vec2 f = (fract(g / cell) - .5) * cell;
  float l = s.r;
  if (invert > .5 && s.g > .75) l = pow(1. - l, 1.6) * .95;
  float r = sqrt(l) * cell * .54;
  float a = smoothstep(.55, -.55, length(f) - r) * step(.004, l) * mix(.55, 1., sqrt(l));
  float solid = step(.25, s.g);
  vec3 c = mix(bg, ink, a);
  o = vec4(c, 1.) * solid;
  vec2 p = vec2(g.x, H - g.y);
  for (int i = 0; i < 7; i++) {
    int j = i == 6 ? 3 : i; int k = i == 6 ? 0 : i + 1; float along;
    float d = seg(p, dip[j], dip[k], along);
    float m = smoothstep(1.3, .5, d) * step(abs(fract(along / 6.) - .5), .2) * glow * .85;
    o = mix(o, vec4(blue, 1.), m);
    float q = length(p - dip[i]);
    o = mix(o, vec4(blue, 1.), exp(-q * q / 60.) * .55 * glow);
    o = mix(o, vec4(mix(blue, ink, .75), 1.), smoothstep(4., 2.8, q) * glow);
  }
}`;
