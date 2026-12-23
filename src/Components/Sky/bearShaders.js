import { CONES } from './bearPose';

export const VERT = `#version 300 es
in vec2 p; void main() { gl_Position = vec4(p, 0., 1.); }`;

// Pass one: ray-march the scene at one pixel per pen stroke.
// r = light, g = what was hit, b = which way the stroke leans.
export const MARCH = `#version 300 es
precision highp float;
out vec4 o;
uniform vec4 A[${CONES}]; uniform vec4 B[${CONES}];
uniform vec3 eyes[2]; uniform vec3 nose, skull, spine, mid;
uniform vec3 ro, fw, rt, up, sun;
uniform vec2 anchor; uniform float cell, H, ppu, dist, travel, fade, time;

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
    float k = i < 4 ? .22 : i < 5 ? .06 : i < 9 ? .085 : i < 11 ? .035 : .10;
    d = smin(d, cone(p, A[i].xyz, B[i].xyz, A[i].w, B[i].w), k);
  }
  return d;
}
float clump(vec3 p) { return noise((p - mid) * vec3(11., 7., 11.)) * .65 + noise((p - mid) * vec3(27., 17., 27.)) * .35; }
float map(vec3 p) { float d = bear(p); return d < .08 ? d - (clump(p) - .5) * .034 : d; }
vec3 normal(vec3 p) {
  vec2 e = vec2(.008, 0.);
  return normalize(vec3(map(p + e.xyy) - map(p - e.xyy), map(p + e.yxy) - map(p - e.yxy), map(p + e.yyx) - map(p - e.yyx)));
}
float lean(vec3 v) { return fract(atan(dot(v, up), dot(v, rt)) / 3.14159265 + 1.); }
const float R = 7.;

void main() {
  vec2 px = vec2(gl_FragCoord.x * cell, H - gl_FragCoord.y * cell);
  vec2 uv = vec2(px.x - anchor.x, anchor.y - px.y) / ppu;
  vec3 rd = normalize(fw * dist + rt * uv.x + up * uv.y);
  o = vec4(0.);

  float t = -1.;
  vec3 oc = ro - mid - vec3(0., .05, 0.);
  float b = dot(oc, rd), h = b * b - dot(oc, oc) + 3.4;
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
    float rim = pow(1. - max(dot(n, -rd), 0.), 2.4);
    float open = clamp(bear(p + n * .16) / .16, 0., 1.);
    float side = max(dot(n, normalize(rt * -.7 - fw * .5 + up * .25)), 0.);
    float l = .075 + key * key * .52 + key * .24 + side * .30 + rim * .60 * (.25 + .75 * max(n.y + .35, 0.));
    float face = smoothstep(.62, .2, length(p - nose));
    l += face * (.03 + .26 * max(dot(n, normalize(-fw + up * .8)), 0.));
    l *= .30 + .70 * open;
    l *= .55 + .90 * clump(p);
    l *= mix(.42, 1., smoothstep(-.05, .55, p.y));
    for (int i = 0; i < 2; i++) l *= .45 + .55 * smoothstep(.02, .075, length(p - eyes[i]));

    // Fur lies back from the nose along the body, then falls towards the paws.
    vec3 back = normalize(mix(-spine, normalize(p - nose), smoothstep(.75, .35, length(p - skull))));
    float leg = smoothstep(.62, .36, p.y);
    vec3 flow = normalize(back * (1. - leg * .8) + vec3(0., -.55 - leg, 0.));
    flow = normalize(flow - n * dot(flow, n));
    float a = lean(flow) + (noise((p - mid) * 9.) - .5) * .30;
    o = vec4(clamp(l, .03, 1.), 1., fract(a + 1.), 1.);
    return;
  }

  // The ground: the top of a small planet, grass and all.
  vec3 gc = ro - vec3(0., -R, 0.);
  float gb = dot(gc, rd), gh = gb * gb - dot(gc, gc) + R * R;
  if (gh > 0.) {
    float s = -gb - sqrt(gh);
    vec3 p = ro + rd * s, n = (p + vec3(0., R, 0.)) / R;
    vec3 q = vec3(atan(n.x, n.y) * R + travel, 0., p.z);
    float bump = noise(q * 1.7) * .55 + noise(q * 6.) * .45;
    float shade = 1.;
    for (float k = 1.; k < 6.; k++) shade = min(shade, .12 + bear(p + sun * k * .16) * 3.);
    float edge = pow(1. - max(dot(n, -rd), 0.), 6.);
    float fall = exp(-dot(p.xz, p.xz) * .13);
    float l = (.03 + .55 * bump * bump * bump) * fall * clamp(shade, 0., 1.) + edge * .34 * exp(-p.x * p.x * .035 - p.z * p.z * .02);
    l *= 1. - smoothstep(fade * .25, fade, px.y - anchor.y);
    float wind = sin(q.x * 1.6 - time * .9 + q.z) * .05 + (noise(q * 5.) - .5) * .22;
    o = vec4(l, .5, fract(.5 + wind + 1.), 1.);
  }
}`;

// Pass two: draw each of those pixels as one stroke of a pen, then lay the Big Dipper on top.
export const STROKES = `#version 300 es
precision highp float;
out vec4 o;
uniform sampler2D img; uniform float cell, dpr, H, invert, glow; uniform vec3 ink, bg, blue; uniform vec2 dip[7]; uniform vec3 eye[2]; uniform vec3 snout; uniform float ppu, awake;
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float seg(vec2 p, vec2 a, vec2 b, out float along) {
  vec2 ba = b - a, pa = p - a; float t = clamp(dot(pa, ba) / dot(ba, ba), 0., 1.);
  along = t * length(ba); return length(pa - ba * t);
}
void main() {
  vec2 g = gl_FragCoord.xy / dpr;
  ivec2 id = ivec2(g / cell), top = textureSize(img, 0) - 1;
  float a = 0.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    ivec2 k = id + ivec2(x, y);
    if (k.x < 0 || k.y < 0 || k.x > top.x || k.y > top.y) continue;
    vec4 s = texelFetch(img, k, 0);
    if (s.a < .5) continue;
    float l = s.r;
    if (invert > .5 && s.g > .75) l = max(pow(1. - l, 1.7) * .95, .17);
    if (l < .012) continue;
    vec2 j = vec2(hash(vec2(k)), hash(vec2(k) + 7.3)) - .5;
    vec2 d = g - (vec2(k) + .5 + j * .55) * cell;
    float an = s.b * 3.14159265; vec2 dir = vec2(cos(an), sin(an));
    float q = sqrt(l), len = cell * (.12 + .62 * q), wide = cell * (.07 + .27 * l + .06 * q);
    float u = clamp(dot(d, dir), -len, len);
    float r = length(d - dir * u) - wide * (1. - .45 * abs(u) / len);
    a = max(a, smoothstep(.5, -.5, r) * min(1., .30 + .85 * q));
  }
  float solid = step(.25, texelFetch(img, clamp(id, ivec2(0), top), 0).g);
  o = vec4(mix(bg, ink, a), 1.) * max(solid, a);

  vec2 p = vec2(g.x, H - g.y);
  // Eyes and nose go on in solid ink, over the fur.
  vec3 dark = invert > .5 ? ink : bg * .55, light = invert > .5 ? bg : ink;
  float er = ppu * .026;
  for (int i = 0; i < 2; i++) {
    vec2 e = p - eye[i].xy; float v = eye[i].z;
    o = mix(o, vec4(dark, 1.), smoothstep(.7, -.7, length(e * vec2(1., 1. / max(awake, .16))) - er) * v);
    o = mix(o, vec4(light, 1.), smoothstep(.7, -.4, length(e - vec2(-er * .30, -er * .36)) - er * .30) * v * step(.6, awake));
  }
  vec2 m = p - snout.xy;
  o = mix(o, vec4(dark, 1.), smoothstep(.8, -.8, length(m * vec2(.82, 1.12)) - ppu * .040) * snout.z);
  o = mix(o, vec4(light, 1.), smoothstep(1., -1., length((m + vec2(ppu * .010, ppu * .017)) * vec2(.6, 1.4)) - ppu * .008) * snout.z * .55);
  if (glow > .01) for (int i = 0; i < 7; i++) {
    int j = i == 6 ? 3 : i; int k = i == 6 ? 0 : i + 1; float along;
    float d = seg(p, dip[j], dip[k], along);
    o = mix(o, vec4(blue, 1.), smoothstep(1.1, .4, d) * glow * .55);
    float q = length(p - dip[i]);
    o = mix(o, vec4(blue, 1.), exp(-q * q / 70.) * .5 * glow);
    o = mix(o, vec4(mix(blue, ink, .8), 1.), smoothstep(3.6, 2.4, q) * glow);
  }
}`;
