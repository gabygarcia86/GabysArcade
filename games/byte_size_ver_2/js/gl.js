/*
 * The renderer: a small WebGL2 engine for one fixed isometric camera.
 * World units are cells: x runs right-down on screen, y left-down, z up. One cell is 64x32 pixels and
 * 40 pixels high. Terrain is real geometry with pixel-art tiles; everything else is a sprite with a
 * proper place in the depth buffer, so things hide behind walls without any sorting.
 */
export const PX = 32, PY = 16, PZ = 40;
export const screenX = (x, y) => (x - y) * PX, screenY = (x, y, z) => (x + y) * PY - z * PZ;
const VERT = `#version 300 es
precision highp float; precision highp int;
uniform vec4 uCam; uniform float uTime; // camera x, y in pixels, half width, half height
vec4 project(vec3 p, vec2 off) {
  vec2 s = vec2((p.x - p.y) * 32., (p.x + p.y) * 16. - p.z * 40.) + off - uCam.xy;
  return vec4(s.x / uCam.z, -s.y / uCam.w, 0., 1.);
}
uniform float uDepth0;
float depthOf(vec3 p) { return clamp(-((p.x + p.y) * .612 + p.z * .5 - uDepth0) / 70., -.999, .999); }
`;
const LIGHT = `
precision highp float; precision highp int; precision highp sampler2DArray; precision highp sampler3D;
uniform highp sampler3D uOcc; uniform vec3 uDim; uniform vec3 uSun, uSunCol, uAmb, uSky, uFog; uniform float uTime;
uniform int uLights; uniform vec4 uLPos[MAXL]; uniform vec3 uLCol[MAXL]; uniform float uFogZ, uDark;
float occ(vec3 p) { return texture(uOcc, p / uDim).r; }
float sunAt(vec3 p) {
#if SHADOWS > 0
  float m = 0.; float stepLen = SHADOWS > 12 ? .26 : .42;
  for (int i = 0; i < SHADOWS; i++) { p += uSun * stepLen; if (p.z > uDim.z) break; float o = occ(p); m = max(m, smoothstep(.42, .92, o) * (1. - float(i) / float(SHADOWS) * .35)); if (m > .97) break; }
  return 1. - m;
#else
  return 1.;
#endif
}
vec3 lights(vec3 p, vec3 n, float wrap) {
  vec3 c = vec3(0.);
  for (int i = 0; i < MAXL; i++) { if (i >= uLights) break; vec3 d = uLPos[i].xyz - p; float q = length(d) / uLPos[i].w; if (q >= 1.) continue;
    float a = (1. - q) * (1. - q), k = max(0., (dot(n, normalize(d + vec3(0., 0., .05))) + wrap) / (1. + wrap)); c += uLCol[i] * a * k; }
  return c;
}
vec3 fogged(vec3 c, float z) { return mix(uFog, c, clamp((z - uFogZ) * .34 + 1., .13, 1.)); }
`;
const TERRAIN_VS = `${VERT}
layout(location=0) in vec3 aPos; layout(location=1) in vec4 aTex; layout(location=2) in float aAo; layout(location=3) in vec4 aTint;
out vec3 vPos; out vec3 vUv; out float vAo; flat out int vFace; out vec4 vTint; out float vF;
void main() { vPos = aPos; vUv = aTex.xyz; vFace = int(aTex.w + .5); vAo = aAo; vTint = aTint; gl_Position = project(aPos, vec2(0.)); gl_Position.z = depthOf(aPos); vF = (aPos.x + aPos.y) * .612 + aPos.z * .5; }`;
const TERRAIN_FS = (o) => `#version 300 es
#define MAXL ${o.lights || 1}
#define SHADOWS ${o.shadows}
${LIGHT}
uniform sampler2DArray uTiles; ${o.normals ? "uniform sampler2DArray uNorm;" : ""}
uniform vec4 uCut; uniform float uCutF; // the player's place on screen: walls in front of the player open up
in vec3 vPos; in vec3 vUv; in float vAo; flat in int vFace; in vec4 vTint; in float vF;
layout(location=0) out vec4 oCol; ${o.mrt ? "layout(location=1) out vec4 oGlow;" : ""}
void main() {
  if (uCut.w > 0. && vF > uCutF + .55 && vPos.z > uCut.z + .55) { vec2 d = (gl_FragCoord.xy - uCut.xy) / uCut.w; float r = dot(d, d); if (r < 1.) { ivec2 q = ivec2(gl_FragCoord.xy) & 1; if (r < .62 || (q.x ^ q.y) == 0) { if (r < .55 || (q.x ^ q.y) == 0) discard; } } }
  vec4 t = texture(uTiles, vUv);
  vec3 N = vFace == 0 ? vec3(0., 0., 1.) : vFace == 1 ? vec3(0., 1., 0.) : vFace == 2 ? vec3(1., 0., 0.) : normalize(vec3(0., 0., 1.));
  vec3 n = N;
  ${o.normals ? `vec3 q = texture(uNorm, vUv).xyz * 2. - 1.; n = vFace == 1 ? vec3(q.x, q.z, q.y) : vFace == 2 ? vec3(q.z, -q.x, q.y) : vec3(q.x, -q.y, q.z); n = normalize(n);` : ""}
  float sh = dot(N, uSun) > 0. ? sunAt(vPos + N * vec3(.5, .5, .27)) : 0.;
  vec3 L = mix(uAmb, uSky, n.z * .5 + .5) * vAo + uSunCol * max(0., dot(n, uSun)) * sh * (vAo * .5 + .5) + lights(vPos, n, .25) * (vAo * .6 + .4);
  vec3 base = t.rgb * vTint.rgb, c = base * L; float g = t.a * (.82 + .18 * sin(uTime * 2.4 + (vPos.x + vPos.y) * .7));
  c = min(c, .66 + (c - .66) * .34); c = mix(c, base * 1.25, g); c = fogged(c, vPos.z);
  oCol = vec4(c, vTint.a); ${o.mrt ? "oGlow = vec4(base * g * clamp((vPos.z - uFogZ) * .34 + 1., 0., 1.), 1.);" : ""}
}`;
// Sprites: one quad each. mode 0 stands upright in front of its foot point, mode 1 is a solid box, mode 2 floats in front of everything
const SPRITE_VS = `${VERT}
layout(location=0) in vec2 aQ; layout(location=1) in vec4 aP; layout(location=2) in vec4 aR; layout(location=3) in vec4 aUv; layout(location=4) in vec4 aTint; layout(location=5) in vec4 aFlash; layout(location=6) in vec4 aKey; layout(location=7) in vec4 aBox;
out vec2 vUv; out vec4 vTint, vFlash, vKey, vBox; out vec3 vPos; out vec2 vOff; out float vLit; flat out float vF0;
void main() {
  vec2 o = (aR.xy + aQ * aR.zw); float s = sin(aP.w), k = cos(aP.w); vec2 r = vec2(o.x * k - o.y * s, o.x * s + o.y * k); 
  vUv = aUv.xy + aQ * aUv.zw; vTint = aTint; vFlash = aFlash; vKey = aKey; vBox = aBox; vOff = r; vLit = aKey.w;
  gl_Position = project(aP.xyz, floor(r + .5));
  vF0 = (aP.x + aP.y) * .612 + aP.z * .5; float up = -r.y / 40.; vPos = vec3(aP.xy, aP.z + max(up, 0.));
  float f = vF0 + aBox.w + up * .5; gl_Position.z = aBox.z > 0. ? 0. : clamp(-(f - uDepth0) / 70., -.999, .999);
}`;
const SPRITE_FS = (o) => `#version 300 es
#define MAXL ${o.lights || 1}
#define SHADOWS ${o.shadows > 12 ? 12 : o.shadows}
${LIGHT}
uniform sampler2D uTex; uniform float uDepth0; uniform vec4 uFlat;
in vec2 vUv; in vec4 vTint, vFlash, vKey, vBox; in vec3 vPos; in vec2 vOff; in float vLit; flat in float vF0;
layout(location=0) out vec4 oCol; ${o.mrt ? "layout(location=1) out vec4 oGlow;" : ""}
void main() {
  vec4 t = texture(uTex, vUv); if (t.a < .5) discard;
  ${o.box ? `{ // where this pixel's line of sight leaves the box towards the camera
    float a = vOff.y / 16., b = vOff.x / 32., X = (a + b) * .5, Y = (a - b) * .5, q = min(min(vBox.x - X, vBox.y - Y), vBox.z / .8); q = max(q, max(max(-vBox.x - X, -vBox.y - Y), 0.));
    float f = vF0 + (X + Y + 2. * q) * .612 + .8 * q * .5; gl_FragDepth = clamp(-(f - uDepth0) / 70., -.999, .999) * .5 + .5; }` : ""}
  if (uFlat.a > 0.) { oCol = uFlat; ${o.mrt ? "oGlow = vec4(0., 0., 0., 1.);" : ""} return; }
  float glow = 0.;
  if (vKey.r + vKey.g + vKey.b > 0. && t.r > .2 && t.g < .13 * t.r && abs(t.r - t.b) < .3 * t.r) { t.rgb = mix(vKey.rgb * t.r, vec3(1.), smoothstep(.93, 1., t.r) * .35); glow = .8; }
  vec3 c = t.rgb * vTint.rgb;
  if (vLit < .99) { float hi = max(t.r, max(t.g, t.b)), sat = hi - min(t.r, min(t.g, t.b)), self = max(glow, smoothstep(.9, 1., hi) * smoothstep(.45, .7, sat) * .45);
    vec3 L = (uAmb + uSky) * .5 + uSunCol * .46 * sunAt(vPos + vec3(0., 0., .55)) + min(lights(vPos + vec3(0., 0., .3), vec3(0., 0., 1.), 1.6) * .6, vec3(.7)); c = mix(c * L, c * 1.1, max(self, vLit)); c = fogged(c, vPos.z); glow = max(glow, self * .6); } else glow = 1.;
  c = mix(c, vFlash.rgb, vFlash.a);
  oCol = vec4(c, vTint.a); ${o.mrt ? "oGlow = vec4(c * glow * vTint.a, 1.);" : ""}
}`;
const FLAT_VS = `${VERT}
layout(location=0) in vec2 aQ; layout(location=1) in vec4 aA; layout(location=2) in vec4 aB; layout(location=3) in vec4 aC; // from+width, to+kind, colour
out vec2 vQ; out vec4 vC; flat out float vK; out vec3 vW;
void main() {
  vC = aC; vK = aB.w; vQ = aQ * 2. - 1.; vec3 p; vec2 off = vec2(0.);
  if (aB.w < 9.5) { // 0 pixel square, 1 beam, 2 soft light
    vec2 a = vec2((aA.x - aA.y) * 32., (aA.x + aA.y) * 16. - aA.z * 40.), b = vec2((aB.x - aB.y) * 32., (aB.x + aB.y) * 16. - aB.z * 40.), d = b - a; float l = length(d); d = l > .01 ? d / l : vec2(1., 0.); vec2 m = vec2(-d.y, d.x);
    p = mix(aA.xyz, aB.xyz, aQ.x); off = (d * vQ.x + m * vQ.y) * aA.w * .5; if (aB.w < .5) off = floor(off + .5);
    gl_Position = project(p, off); gl_Position.z = depthOf(p + vec3(.25, .25, 0.)); if (aB.w > 1.5) gl_Position.z = depthOf(p + vec3(1.2, 1.2, 0.)); vW = p;
  } else { p = vec3(aA.xy + vQ * aB.xy, aA.z + .02); gl_Position = project(p, vec2(0.)); gl_Position.z = depthOf(p + vec3(.05, .05, .02)); vW = p; }
}`;
const FLAT_FS = (o) => `#version 300 es
precision highp float; uniform float uTime; in vec2 vQ; in vec4 vC; flat in float vK; in vec3 vW;
layout(location=0) out vec4 oCol; ${o.mrt ? "layout(location=1) out vec4 oGlow;" : ""}
void main() {
  float a = 1., g = 1.; int k = int(vK + .5); vec3 c = vC.rgb;
  if (k == 1) { float e = abs(vQ.y); a = e < .34 ? 1. : .45; c = mix(c, vec3(1.), e < .34 ? .75 : 0.); }
  else if (k == 2) { float e = length(vQ); a = max(0., 1. - e); a *= a; a = floor(a * 9. + .5) / 9.; g = .4; }
  else if (k == 10) { a = smoothstep(1., .55, length(vQ)); a = floor(a * 4. + .5) / 4.; g = 0.; } // shadow
  else if (k == 11) { float e = length(vQ); a = e > 1. ? 0. : e > .86 ? 1. : .22 + .2 * sin(uTime * 14.); } // danger zone
  else if (k == 17) { a = length(vQ) > 1. ? 0. : 1.; g = 0.; } // filled dot
  else if (k == 12) { float e = length(vQ); a = e > 1. || e < .8 ? 0. : 1.; } // ring
  else if (k == 13) { vec2 q = abs(vQ); float e = max(q.x, q.y); a = e > .93 ? .9 : fract((vW.x + vW.y) * 1.5 - uTime) < .5 ? .34 : .16; } // danger square
  else if (k == 14 || k == 15) { vec2 q = k == 14 ? vW.xy : vW.yx; float s = vC.a > 0. ? 1. : -1.; float u = q.x * 1.0 - uTime * s * 1.6, v = abs(fract(q.y) - .5) * 1.2; a = fract(u + v * s) < .3 && v < .42 ? .85 : .1; oCol = vec4(c, a); ${o.mrt ? "oGlow = vec4(c * a * .5, 1.);" : ""} return; } // moving belt
  else if (k == 16) { vec2 q = vQ; float e = length(q), an = atan(q.y, q.x) / 6.2832; a = e > 1. ? 0. : (fract(an * 3. + e * 2. - uTime * .9) < .35 ? .9 : .25) * smoothstep(1., .75, e); if (e < .3) { c = vec3(0.); a = 1.; } } // black hole
  if (a * vC.a <= .004) discard;
  oCol = vec4(c, a * vC.a); ${o.mrt ? "oGlow = vec4(c * a * vC.a * g, 1.);" : ""}
}`;
const LIQ_FS = (o) => `#version 300 es
#define MAXL ${o.lights || 1}
#define SHADOWS 0
${LIGHT}
in vec2 vUv; in vec3 vPos; flat in vec4 vA; layout(location=0) out vec4 oCol; ${o.mrt ? "layout(location=1) out vec4 oGlow;" : ""}
float h(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + vec2(1., 1.)), f.x), f.y); }
void main() {
  vec2 flow = vA.yz, p = floor(vPos.xy * 32.) / 32.; int k = int(vA.x + .5); float t = uTime;
  // Two layers that fade into each other, so the pattern flows without ever jumping back
  float a = fract(t * .35), b = fract(t * .35 + .5), w = abs(a - .5) * 2.; 
  float w1 = mix(n((p - flow * a * 2.) * 2.1), n((p - flow * b * 2.) * 2.1 + 7.), w), w2 = mix(n((p - flow * a * 2.5) * 5. + 3.), n((p - flow * b * 2.5) * 5. + 11.), w), v = w1 * .65 + w2 * .35;
  float shore = max(max(occ(vPos + vec3(.55, 0., 0.)), occ(vPos - vec3(.55, 0., 0.))), max(occ(vPos + vec3(0., .55, 0.)), occ(vPos - vec3(0., .55, 0.))));
  vec3 c; float g = .3, al = .86;
  if (k == 0) { vec2 q = p - flow * t * 1.4, cell = floor(q * vec2(3.)); vec3 rgb = vec3(h(cell.xx + floor(cell.y * .34)), h(cell.xx + 3.1 + floor(cell.y * .34)), h(cell.xx + 7.7)); c = mix(vec3(.03, .06, .25), vec3(.1, .5, 1.), v); vec3 band = .5 + .5 * cos(6.283 * (dot(p, vec2(flow.y, flow.x)) * .22 + vec3(0., .33, .67))); c = mix(c, band, step(.56, v) * .75); g = step(.56, v) * .7 + .1; } // RGB river
  else if (k == 1) { c = mix(vec3(.02, .2, .45), vec3(.12, .75, .95), floor(v * 5.) / 5.); c += step(.7, v) * .3; al = .8; g = .25; } // coolant
  else if (k == 2) { c = mix(vec3(.35, .03, .02), vec3(1., .55, .08), floor(smoothstep(.25, .75, v) * 5.) / 5.); c = mix(c, vec3(1., .95, .6), step(.72, v)); al = 1.; g = .9; } // molten solder
  else if (k == 3) { c = mix(vec3(.08, .25, .02), vec3(.65, .95, .12), floor(v * 5.) / 5.); float bub = step(.93, n(p * 6. + vec2(0., t * .8))); c += bub * .4; al = .92; g = .4; } // leaked memory
  else { vec2 q = floor(p * 8.) / 8.; float s = h(q + floor(t * 5.) * .13); c = mix(vec3(.03, 0., .08), vec3(.35, .04, .6), floor(v * 4.) / 4.); c = mix(c, s > .5 ? vec3(1., .16, .82) : vec3(.3, .97, 1.), step(.93, s)); al = .97; g = .5; } // corruption
  c += smoothstep(.35, .75, shore + v * .25) * (k == 2 ? vec3(.5, .4, .1) : k == 4 ? vec3(.6, .1, .5) : vec3(.45, .55, .6));
  vec3 L = k == 2 || k == 4 ? vec3(1.) : uAmb + uSky * .6 + uSunCol * .5 + lights(vPos, vec3(0., 0., 1.), .5);
  oCol = vec4(fogged(c * mix(L, vec3(1.), g), vPos.z), al); ${o.mrt ? "oGlow = vec4(c * g * .8, 1.);" : ""}
}`;
const LIQ_VS = `${VERT}
layout(location=0) in vec2 aQ; layout(location=1) in vec4 aA; layout(location=2) in vec4 aB; layout(location=3) in vec4 aC; out vec2 vUv; out vec3 vPos; flat out vec4 vA;
void main() { vPos = vec3(aA.xy + aQ * aB.xy, aA.z); vUv = aQ; vA = aC; gl_Position = project(vPos, vec2(0.)); gl_Position.z = depthOf(vPos); }`;
const QUAD_VS = `#version 300 es
layout(location=0) in vec2 aQ; out vec2 vUv; void main() { vUv = aQ; gl_Position = vec4(aQ * 2. - 1., 0., 1.); }`;
// The far background: the rest of the computer, out of focus, with data running through it
const BACK_FS = `#version 300 es
precision highp float; in vec2 vUv; uniform vec2 uSize, uScroll; uniform float uTime; uniform vec3 uA, uB, uC; uniform int uKind; layout(location=0) out vec4 o; layout(location=1) out vec4 g;
float h(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
void main() {
  vec2 s = vUv * uSize; s.y = uSize.y - s.y; vec3 c = mix(uB, uA, smoothstep(.0, 1., vUv.y)); vec3 e = vec3(0.);
  for (int l = 0; l < 2; l++) {
    float d = l == 0 ? .25 : .5, z = l == 0 ? 26. : 46.; vec2 p = s + uScroll * d; vec2 w = vec2(p.x / 2. + p.y, p.y - p.x / 2.) / z; vec2 i = floor(w), f = fract(w); float q = h(i + float(l) * 17.);
    float line = 0.; if (uKind == 0 || uKind == 3) { line = q < .45 ? step(abs(f.x - .5), .045) : q < .8 ? step(abs(f.y - .5), .045) : step(abs(length(f - .5) - .2), .05); }
    else if (uKind == 1) { float hgt = q; line = step(.2, f.x) * step(.2, f.y) * step(.62, hgt) * (step(.5, fract(f.x * 4.)) * step(.5, fract(f.y * 4.))) * step(.45, h(i * 3.1 + floor(f * 4.))); }
    else if (uKind == 2) { line = step(abs(length(f - .5) - .3), .05) * step(.55, q) + step(abs(f.x - .5), .03) * step(q, .3); }
    else { float r = length(p - uSize * vec2(.5, .3) ) / 46.; line = step(.86, fract(r - uTime * .02)) * .7 + step(.985, h(floor(p / 6.) + floor(uTime * 3.))) ; }
    float pulse = uKind == 1 ? .7 : smoothstep(.9, 1., sin((q < .45 ? w.y : w.x) * .7 - uTime * (1. + q) + q * 40.)); float k = l == 0 ? .35 : .55;
    c = mix(c, uC, line * .13 * k * 2.); e += uC * line * pulse * k * .55;
  }
  float st = step(.9965, h(floor((s + uScroll * .12) / 3.))); e += uC * st * (.35 + .35 * sin(uTime * 2. + s.x));
  o = vec4(c + e, 1.); g = vec4(e * .7, 1.);
}`;
// Energy space, the place where Byte evolves: light that fills the picture, dithered into six colours.
// p counts from the middle of the light, a is the angle (0 to 1) and d the distance in pixels
const SPACE_VS = `#version 300 es
layout(location=0) in vec2 aQ; out vec2 vUv; void main() { vUv = aQ; gl_Position = vec4(aQ * 2. - 1., .9999, 1.); }`;
const SPACE_FS = (o) => `#version 300 es
precision highp float; in vec2 vUv; uniform vec2 uSize, uC; uniform float uTime, uCover, uPow; uniform int uKind; uniform vec3 uPal[6];
layout(location=0) out vec4 o; ${o.mrt ? "layout(location=1) out vec4 g;" : ""}
float h(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + vec2(1., 1.)), f.x), f.y); }
float bayer(ivec2 p) { int x = p.x & 3, y = p.y & 3, q = x ^ y; return (float(((q & 1) << 3) | ((y & 1) << 2) | (q & 2) | ((y & 2) >> 1)) + .5) / 16.; }
vec3 hue(float x) { return clamp(abs(fract(x + vec3(0., .667, .333)) * 6. - 3.) - 1., 0., 1.); }
void main() {
  vec2 cell = floor(vUv * uSize * .5), p = cell * 2. + 1. - uC; float d = length(p), a = atan(p.y, p.x) / 6.28319 + .5, t = uTime, b = bayer(ivec2(cell)), far = length(uSize) * .62, v = 0.; vec3 add = vec3(0.);
  float edge = uCover * (far + 40.) - d - n(vec2(a * 40., t * 3.)) * 26. * (1. - uCover); if (uCover < 1. && edge < 0.) discard;
  if (uKind == 1) { // graphics card: a tunnel of flickering triangles with an RGB frame
    float w = 30. - 4.2 * log(d + 12.) + t * (1.4 + uPow * 2.), u = a * 16. + floor(w) * .5; vec2 i = floor(vec2(u, w)), f = fract(vec2(u, w)); float tri = step(f.x, f.y), q = h(i + tri * 7.3 + floor(t * 2.) * .37 * step(.8, h(i)));
    float wide = clamp(9. / (d + 4.), .06, .3), line = max(max(step(f.x, wide), step(f.y, wide)), step(abs(f.x - f.y), wide)); v = .2 + q * q * 2.4; if (line > .5) { v = 2.6; add = (hue(i.y * .13 - t * .2) - .4) * .6 * smoothstep(20., 90., d); } v += max(0., (70. - d) / 24.); }
  else if (uKind == 2) { // memory: walls of bits that switch on and off
    float w = 40. - 3.6 * log(d + 14.) + t * (1.1 + uPow * 1.8), u = a * 32.; vec2 i = floor(vec2(u, w * 2.)), f = fract(vec2(u, w * 2.)); float on = step(.52, h(i + floor(t * 3. + h(i) * 3.) * .11)), box = step(.16, f.x) * step(f.x, .84) * step(.2, f.y) * step(f.y, .8);
    v = .5 + box * (on * (1.5 + h(i * 1.7) * 1.4) + .5) + max(0., (60. - d) / 20.) - step(d, 60.) * box * .3; }
  else if (uKind == 3) { // processor: glowing gears that turn into each other, and rising heat
    float r = (d - 30.) / 44., i = floor(r), f = fract(r), way = mod(i, 2.) * 2. - 1., teeth = step(.5, fract(a * (10. + i * 6.) + t * way * (.12 + uPow * .3) / (1. + i * .3))), rim = step(f, .56 + teeth * .24) * step(.1, f), hot = n(vec2(p.x * .03, p.y * .03 - t * 2.2)) * .6 + n(vec2(p.x * .09, p.y * .07 - t * 4.)) * .4;
    v = .3 + hot * 1.9 + rim * (d > 30. ? 1.15 : 0.) - d / 420. + max(0., (64. - d) / 18.); if (rim > .5 && f < .18) v += .9; }
  else if (uKind == 4) { // motherboard: falling code
    vec2 q = floor(vUv * uSize / vec2(10., 14.)), i = mod(floor(vUv * uSize), vec2(10., 14.)); float fall = fract(vUv.y + t * (.16 + h(q.xx) * .4 + uPow * .3) + h(q.xx + 3.)), head = pow(1. - fall, 3.), bit = step(.42, h(floor(i / 2.) + q * 3.1 + floor(t * 6. * h(q)) * .7)) * step(i.x, 7.) * step(i.y, 11.);
    float ring = exp(-pow((fract(d / 190. - t * .5) - .5) * 9., 2.)); v = .35 + bit * head * 4.6 + ring * .9 + max(0., (58. - d) / 17.); }
  else if (uKind == 5) { // hard drive: a giant record of light under a northern sky
    float w = floor(d / 7.), sp = h(vec2(w, 3.)), data = step(.45, h(vec2(floor(a * 60. + t * (4. + sp * 9.) * (.5 + uPow)), w))), sky = n(vec2(p.x * .012 + sin(p.y * .02 + t) * .6, t * .3)) * (.5 + .5 * sin(p.x * .05 + n(vec2(p.x * .02, t)) * 5.));
    v = .7 + data * (.5 + sp * 1.3) + sky * 1.8 - d / 330. + max(0., (62. - d) / 17.); add = (hue(a + t * .05 + d * .002) - .5) * .3 * smoothstep(10., 90., d); }
  else if (uKind == 6) { // the big moment: sunbeams
    float s = sin((a * 12. + t * .16) * 6.28319), q = sin((a * 30. - t * .24) * 6.28319); v = (s > 0. ? 3.05 : 1.5) + (q > .6 ? .7 : 0.) - d / 200. + max(0., (80. - d) / 24.) + .7 * exp(-pow((fract(d / 240. - t * .7) - .5) * 10., 2.)); }
  else { v = 1.4 + uPow + 1.25 * sin((a * 3. + t * (.3 + uPow * .3)) * 6.28319 + 5. * log(d + 14.)) + max(0., (54. + uPow * 20. - d) / 19.) - d / 220.; float s = h(vec2(floor(a * 90.), 1.)), z = fract(s * 7. - t * (.3 + s * .5)); if (s > .6 && abs(d - (1. - z) * (1. - z) * far) < 9. * (1.2 - z)) v += 2.; }
  if (uCover < 1. && edge < 12.) v = 4.6; int k = int(clamp(floor(v + b), 0., 5.)); vec3 c = uPal[k] + add * (.4 + .12 * float(k)); o = vec4(c, 1.); ${o.mrt ? "g = vec4(c * (k > 3 ? .5 : k == 3 ? .16 : 0.), 1.);" : ""}
}`;
const BLUR_FS = `#version 300 es
precision highp float; in vec2 vUv; uniform sampler2D uTex; uniform vec2 uStep; layout(location=0) out vec4 o;
void main() { vec3 c = texture(uTex, vUv).rgb * .227; c += (texture(uTex, vUv + uStep * 1.385).rgb + texture(uTex, vUv - uStep * 1.385).rgb) * .316; c += (texture(uTex, vUv + uStep * 3.231).rgb + texture(uTex, vUv - uStep * 3.231).rgb) * .0702; o = vec4(c, 1.); }`;
const POST_FS = `#version 300 es
precision highp float; in vec2 vUv; uniform sampler2D uTex, uBloom; uniform vec2 uSize; uniform float uBloomK, uGlitch, uTime, uFade, uVig; uniform vec4 uTintCol; layout(location=0) out vec4 o;
float h(float p) { return fract(sin(p * 127.1) * 43758.5453); }
void main() {
  vec2 uv = vUv; 
  if (uGlitch > 0.) { float row = floor(uv.y * 40.), r = h(row + floor(uTime * 18.)); if (r < uGlitch * .6) uv.x += (h(row * 3.7 + floor(uTime * 24.)) - .5) * .09 * uGlitch; }
  vec3 c = texture(uTex, uv).rgb;
  if (uGlitch > 0.) { c.r = texture(uTex, uv + vec2(.006 * uGlitch, 0.)).r; c.b = texture(uTex, uv - vec2(.006 * uGlitch, 0.)).b; }
  if (uBloomK > 0.) c += texture(uBloom, uv).rgb * uBloomK;
  vec2 d = vUv - .5; c *= 1. - dot(d, d) * uVig; c = mix(c, uTintCol.rgb, uTintCol.a);
  // Fades close in as big pixels, like an old transition
  if (uFade > 0.) { vec2 q = floor(vUv * uSize / 14.); float t = h(q.x * 1.7 + q.y * 31.3) * .5 + length(d) * .6; if (t < uFade * 1.15) c = vec3(.02, .02, .05); }
  o = vec4(c, 1.);
}`;
const QUAD = new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]);
const TV = 12; // floats per terrain vertex

export function createRenderer(canvas) {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: "high-performance", preserveDrawingBuffer: false });
  if (!gl) return null;
  const R = { gl, canvas, W: 640, H: 360, scale: 2, stats: {}, opts: null, ready: false };
  let progs = {}, fbo = {}, occTex = null, tiles = null, norms = null, chunks = [], dim = [8, 8, 8], waiting = true;
  const textures = new Map(), quad = gl.createBuffer(), post = gl.createVertexArray();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, QUAD, gl.STATIC_DRAW);
  gl.bindVertexArray(post); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const inst = (floats, sizes) => { const vao = gl.createVertexArray(), buf = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ARRAY_BUFFER, buf); let o = 0; sizes.forEach((n, i) => { gl.enableVertexAttribArray(i + 1); gl.vertexAttribPointer(i + 1, n, gl.FLOAT, false, floats * 4, o * 4); gl.vertexAttribDivisor(i + 1, 1); o += n; }); return { vao, buf, floats, data: new Float32Array(floats * 1024), n: 0 }; };
  const spr = inst(28, [4, 4, 4, 4, 4, 4, 4]), flat = inst(12, [4, 4, 4]), liq = inst(12, [4, 4, 4]);
  const grow = (b) => { if ((b.n + 1) * b.floats > b.data.length) { const d = new Float32Array(b.data.length * 2); d.set(b.data); b.data = d; } };
  const boxes = { vao: gl.createVertexArray(), buf: gl.createBuffer(), data: new Float32Array(TV * 6 * 512), n: 0 };
  const terrainVao = (vao, buf) => { gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); [[0, 3, 0], [1, 4, 3], [2, 1, 7], [3, 4, 8]].forEach(([l, n, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, TV * 4, o * 4); }); };
  terrainVao(boxes.vao, boxes.buf);

  function program(vs, fs, name) {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(`${name}: ${gl.getShaderInfoLog(h)}`); gl.attachShader(p, h); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(`${name}: ${gl.getProgramInfoLog(p)}`);
    const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i).name; u[a.replace("[0]", "")] = gl.getUniformLocation(p, a); }
    return { p, u };
  }
  // q: { shadows, lights, normals, bloom, backdrop, res }
  R.setQuality = (q) => {
    R.opts = q; const mrt = q.bloom > 0;
    for (const k in progs) gl.deleteProgram(progs[k].p);
    const o = { ...q, mrt, normals: q.normals && !!norms };
    const back = mrt ? BACK_FS : BACK_FS.replace("layout(location=1) out vec4 g;", "").replace(/g = vec4\(e.*?;/, "");
    progs = { terrain: program(TERRAIN_VS, TERRAIN_FS(o), "terrain"), sprite: program(SPRITE_VS, SPRITE_FS(o), "sprite"), box: program(SPRITE_VS, SPRITE_FS({ ...o, box: true }), "box"), flat: program(FLAT_VS, FLAT_FS(o), "flat"), liquid: program(LIQ_VS, LIQ_FS(o), "liquid"), back: program(QUAD_VS, back, "back"), space: program(SPACE_VS, SPACE_FS(o), "space"), blur: program(QUAD_VS, BLUR_FS, "blur"), post: program(QUAD_VS, POST_FS, "post") };
    targets();
  };
  function tex2d(w, h, linear) { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); const f = linear ? gl.LINEAR : gl.NEAREST; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, f); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; }
  function targets() {
    if (!R.opts) return;
    for (const k of ["col", "glow", "b1", "b2"]) if (fbo[k]) gl.deleteTexture(fbo[k]); for (const k of ["main", "f1", "f2"]) if (fbo[k]) gl.deleteFramebuffer(fbo[k]); if (fbo.depth) gl.deleteRenderbuffer(fbo.depth);
    const w = Math.max(2, Math.round(R.W * R.opts.res)), h = Math.max(2, Math.round(R.H * R.opts.res)), mrt = R.opts.bloom > 0; fbo = { w, h, main: gl.createFramebuffer(), col: tex2d(w, h, R.opts.res < 1), depth: gl.createRenderbuffer() };
    gl.bindRenderbuffer(gl.RENDERBUFFER, fbo.depth); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo.main); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, fbo.col, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, fbo.depth);
    if (mrt) { fbo.glow = tex2d(w, h, true); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, fbo.glow, 0); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]); fbo.bw = w >> 2; fbo.bh = h >> 2; for (const [t, f] of [["b1", "f1"], ["b2", "f2"]]) { fbo[t] = tex2d(fbo.bw, fbo.bh, true); fbo[f] = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo[f]); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, fbo[t], 0); } } else gl.drawBuffers([gl.COLOR_ATTACHMENT0]);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  // Only the size of the picture, without building the shaders again
  R.setRes = (res) => { if (!R.opts || R.opts.res === res) return; R.opts = { ...R.opts, res }; targets(); };
  R.resize = (W, H) => { if (W === R.W && H === R.H && fbo.main) return; R.W = W; R.H = H; targets(); };
  R.sheet = (key, img) => { if (textures.has(key)) gl.deleteTexture(textures.get(key).t); const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); textures.set(key, { t, w: img.width, h: img.height }); };
  R.dropSheet = (key) => { const t = textures.get(key); if (t) { gl.deleteTexture(t.t); textures.delete(key); } };
  // data: colour (alpha = glow) and normals, 32x32 pixels per layer
  R.setTiles = (color, normal, n) => {
    for (const t of [tiles, norms]) if (t) gl.deleteTexture(t);
    [tiles, norms] = [color, normal].map((d) => { if (!d) return null; const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.RGBA8, 32, 32, n, 0, gl.RGBA, gl.UNSIGNED_BYTE, d); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, k, v); return t; });
  };
  // meshes: [{ data: Float32Array, box: screen bounds }]; occ: Uint8Array w*d*h (h in half cells)
  R.setTerrain = (meshes, occ, w, d, h) => {
    R.dropTerrain();
    chunks = meshes.map((m) => { const vao = gl.createVertexArray(), buf = gl.createBuffer(); terrainVao(vao, buf); gl.bufferData(gl.ARRAY_BUFFER, m.data, gl.STATIC_DRAW); return { vao, buf, n: m.data.length / TV, box: m.box, id: m.id }; });
    dim = [w, d, h / 2]; occTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_3D, occTex); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage3D(gl.TEXTURE_3D, 0, gl.R8, w, d, h, 0, gl.RED, gl.UNSIGNED_BYTE, occ); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_R, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_3D, k, v);
  };
  R.updateChunk = (m, occ) => { const c = chunks.find((q) => q.id === m.id); if (c) { gl.bindBuffer(gl.ARRAY_BUFFER, c.buf); gl.bufferData(gl.ARRAY_BUFFER, m.data, gl.STATIC_DRAW); c.n = m.data.length / TV; } if (occ) { gl.bindTexture(gl.TEXTURE_3D, occTex); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage3D(gl.TEXTURE_3D, 0, 0, 0, 0, dim[0], dim[1], dim[2] * 2, gl.RED, gl.UNSIGNED_BYTE, occ); } };
  R.dropTerrain = () => { for (const c of chunks) { gl.deleteVertexArray(c.vao); gl.deleteBuffer(c.buf); } chunks = []; if (occTex) gl.deleteTexture(occTex); occTex = null; };

  // ---------- One frame
  let cam, env, early, spaces, opaque, solid, clear, clearFlat, addFlat, ground, texts, liquids, alphaBoxes, sil;
  R.begin = (camera, environment, time) => { cam = camera; env = environment; env.time = time; early = null; spaces = []; opaque = new Map(); solid = new Map(); clear = []; clearFlat = []; addFlat = []; ground = []; texts = []; liquids = []; alphaBoxes = []; sil = null; boxes.n = 0; };
  const NONE = {};
  // o: scale, tint [r,g,b], alpha, flash [r,g,b,a], key [r,g,b], glow (1 = shines), bias (towards the camera), rot, box [w,d,h], add, sil
  R.sprite = (sheet, f, x, y, z, o = NONE) => { const it = [sheet, f, x, y, z, o]; if (o.sil) sil = it; if (o.add || (o.alpha ?? 1) < 1) { clear.push(it); return; } const m = o.box ? solid : opaque; let l = m.get(sheet); if (!l) m.set(sheet, (l = [])); l.push(it); };
  // Energy space: everything drawn so far ends up behind it. o: kind, pal (6 colors), cover (0 to 1), power, x, y, z (its middle)
  R.space = (o) => { if (!early) { early = opaque; opaque = new Map(); } spaces.push(o); };
  R.pixel = (x, y, z, size, r, g, b, a = 1, glow = true) => (glow ? addFlat : clearFlat).push(x, y, z, size, x, y, z, 0, r, g, b, a);
  R.beam = (x, y, z, X, Y, Z, w, r, g, b, a = 1) => addFlat.push(x, y, z, w, X, Y, Z, 1, r, g, b, a);
  R.glow = (x, y, z, size, r, g, b, a = 0.5) => addFlat.push(x, y, z, size, x, y, z, 2, r, g, b, a);
  // kinds: 10 shadow, 11 danger zone, 12 ring, 13 danger square, 14/15 belts, 16 black hole
  R.decal = (kind, x, y, z, rx, ry, r, g, b, a) => ground.push(x, y, z, 0, rx, ry, 0, kind, r, g, b, a);
  R.liquid = (x, y, z, w, d, kind, fx, fy) => liquids.push([x, y, z, w, d, kind, fx, fy]);
  // A textured block that isn't part of the terrain. m: { top: [4 layers], cap: [2], body: [2] }
  R.block = (x0, y0, z0, x1, y1, z1, m, tint = [1, 1, 1], alpha = 1, u0 = 0, v0 = 0) => { if (alpha < 1) alphaBoxes.push([x0, y0, z0, x1, y1, z1, m, tint, alpha, u0, v0]); else pushBox(x0, y0, z0, x1, y1, z1, m, tint, 1, u0, v0); };
  function vert(x, y, z, u, v, layer, face, ao, t, a) { if ((boxes.n + 1) * TV > boxes.data.length) { const d = new Float32Array(boxes.data.length * 2); d.set(boxes.data); boxes.data = d; } boxes.data.set([x, y, z, u, v, layer, face, ao, t[0], t[1], t[2], a], boxes.n++ * TV); }
  function quadTo(p, uv, layer, face, ao, t, a) { for (const i of [0, 1, 2, 2, 1, 3]) vert(...p[i], ...uv[i], layer, face, ao, t, a); }
  function pushBox(x0, y0, z0, x1, y1, z1, m, t, a, u0, v0) {
    const w = x1 - x0, d = y1 - y0, h = z1 - z0;
    for (let i = 0; i < w - 0.001; i++) for (let j = 0; j < d - 0.001; j++) { const w1 = Math.min(1, w - i), d1 = Math.min(1, d - j), X = x0 + i, Y = y0 + j; quadTo([[X, Y, z1], [X + w1, Y, z1], [X, Y + d1, z1], [X + w1, Y + d1, z1]], [[0, 0], [w1, 0], [0, d1], [w1, d1]], m.top[((i + u0) & 1) + ((j + v0) & 1) * 2], 0, 1, t, a); }
    for (let k = 0; k < h - 0.001; k++) { const h1 = Math.min(1, h - k), Z = z1 - k, ao = 1 - k * 0.12; const L = (q) => (k ? m.body : m.cap)[q & 1];
      for (let i = 0; i < w - 0.001; i++) { const w1 = Math.min(1, w - i), X = x0 + i; quadTo([[X, y1, Z], [X + w1, y1, Z], [X, y1, Z - h1], [X + w1, y1, Z - h1]], [[0, 0], [w1, 0], [0, h1], [w1, h1]], L(i + u0), 1, ao, t, a); }
      for (let j = 0; j < d - 0.001; j++) { const d1 = Math.min(1, d - j), Y = y1 - j; quadTo([[x1, Y, Z], [x1, Y - d1, Z], [x1, Y, Z - h1], [x1, Y - d1, Z - h1]], [[0, 0], [d1, 0], [0, h1], [d1, h1]], L(j + v0), 2, ao, t, a); } }
  }
  // Text in the world, drawn over everything. glyphs: { sheet, index, cell: [w, h], width(c) }
  R.text = (str, x, y, z, o) => texts.push([str, x, y, z, o]);

  const put = (b, vals) => { grow(b); b.data.set(vals, b.n++ * b.floats); };
  function pushSprite([sheet, f, x, y, z, o]) {
    const T = textures.get(sheet); if (!T || !f) return; const s = o.scale ?? 1, sx = s * (o.sx ?? 1), sy = s * (o.sy ?? 1), t = o.tint, k = o.key, fl = o.flash, bx = o.box;
    grow(spr); const d = spr.data, i = spr.n++ * 28;
    d[i] = x; d[i + 1] = y; d[i + 2] = z; d[i + 3] = o.rot || 0; d[i + 4] = f[4] * sx + (o.ox || 0); d[i + 5] = f[5] * sy + (o.oy || 0); d[i + 6] = f[2] * sx; d[i + 7] = f[3] * sy; d[i + 8] = f[0] / T.w; d[i + 9] = f[1] / T.h; d[i + 10] = f[2] / T.w; d[i + 11] = f[3] / T.h;
    d[i + 12] = t ? t[0] : 1; d[i + 13] = t ? t[1] : 1; d[i + 14] = t ? t[2] : 1; d[i + 15] = o.alpha ?? 1; d[i + 16] = fl ? fl[0] : 0; d[i + 17] = fl ? fl[1] : 0; d[i + 18] = fl ? fl[2] : 0; d[i + 19] = fl ? fl[3] : 0; d[i + 20] = k ? k[0] : 0; d[i + 21] = k ? k[1] : 0; d[i + 22] = k ? k[2] : 0; d[i + 23] = o.glow || 0;
    d[i + 24] = bx ? bx[0] / 2 : 0; d[i + 25] = bx ? bx[1] / 2 : 0; d[i + 26] = bx ? bx[2] : 0; d[i + 27] = o.bias ?? 0.42;
  }
  let calls = 0, tris = 0;
  function common(pr) {
    const u = pr.u, q = R.opts; gl.useProgram(pr.p);
    if (u.uCam) gl.uniform4f(u.uCam, cam.x, cam.y, R.W / 2 / (cam.zoom || 1), R.H / 2 / (cam.zoom || 1)); if (u.uDepth0) gl.uniform1f(u.uDepth0, cam.f); if (u.uTime) gl.uniform1f(u.uTime, env.time);
    if (!u.uSun && !u.uAmb) return;
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_3D, occTex); if (u.uOcc) gl.uniform1i(u.uOcc, 1); if (u.uDim) gl.uniform3f(u.uDim, ...dim);
    if (u.uSun) gl.uniform3f(u.uSun, -0.52, 0.27, 0.81); if (u.uSunCol) gl.uniform3f(u.uSunCol, ...env.sun); if (u.uAmb) gl.uniform3f(u.uAmb, ...env.ambient); if (u.uSky) gl.uniform3f(u.uSky, ...env.sky); if (u.uFog) gl.uniform3f(u.uFog, ...env.fog); if (u.uFogZ) gl.uniform1f(u.uFogZ, env.fogZ ?? 0);
    const L = env.lights, n = Math.min(L.length, q.lights); if (u.uLights) { gl.uniform1i(u.uLights, n); if (n) { const p = new Float32Array(n * 4), c = new Float32Array(n * 3); for (let i = 0; i < n; i++) { p.set([L[i].x, L[i].y, L[i].z, L[i].r], i * 4); c.set(L[i].c, i * 3); } gl.uniform4fv(u.uLPos, p); gl.uniform3fv(u.uLCol, c); } }
  }
  function flush(pr, sheet) { if (!spr.n) return; const T = textures.get(sheet); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, T.t); gl.uniform1i(pr.u.uTex, 0); gl.bindVertexArray(spr.vao); gl.bindBuffer(gl.ARRAY_BUFFER, spr.buf); gl.bufferData(gl.ARRAY_BUFFER, spr.data.subarray(0, spr.n * 28), gl.DYNAMIC_DRAW); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, spr.n); calls++; tris += spr.n * 2; spr.n = 0; }
  function flats(list) { if (!list.length) return; const d = new Float32Array(list); common(progs.flat); gl.bindVertexArray(flat.vao); gl.bindBuffer(gl.ARRAY_BUFFER, flat.buf); gl.bufferData(gl.ARRAY_BUFFER, d, gl.DYNAMIC_DRAW); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, d.length / 12); calls++; tris += d.length / 6; }
  function drawBoxes(pr) { if (!boxes.n) return; gl.bindVertexArray(boxes.vao); gl.bindBuffer(gl.ARRAY_BUFFER, boxes.buf); gl.bufferData(gl.ARRAY_BUFFER, boxes.data.subarray(0, boxes.n * TV), gl.DYNAMIC_DRAW); gl.drawArrays(gl.TRIANGLES, 0, boxes.n); calls++; tris += boxes.n / 3; boxes.n = 0; }
  function terrainSetup() { const pr = progs.terrain, u = pr.u; common(pr); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D_ARRAY, tiles); gl.uniform1i(u.uTiles, 2); if (u.uNorm) { gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D_ARRAY, norms); gl.uniform1i(u.uNorm, 3); }
    const c = cam.cut; if (c) { const k = R.opts.res, zoom = cam.zoom || 1, sx = (screenX(c.x, c.y) - cam.x) * zoom + R.W / 2, sy = (screenY(c.x, c.y, c.z + 0.5) - cam.y) * zoom + R.H / 2; gl.uniform4f(u.uCut, sx * k, (R.H - sy) * k, c.z, c.r * k * zoom); gl.uniform1f(u.uCutF, (c.x + c.y) * 0.612 + c.z * 0.5); } else gl.uniform4f(u.uCut, 0, 0, 0, 0); return pr; }
  const GREATER = [0.35, 0.9, 1, 0.55];
  R.end = (fx = NONE) => {
    if (!R.opts || !tiles || !occTex || gl.isContextLost()) return;
    calls = tris = 0; const q = R.opts, mrt = q.bloom > 0;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo.main); gl.viewport(0, 0, fbo.w, fbo.h); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.depthMask(true); gl.disable(gl.DEPTH_TEST); gl.clearDepth(1); gl.clear(gl.DEPTH_BUFFER_BIT);
    { const { p, u } = progs.back; gl.useProgram(p); gl.uniform2f(u.uSize, R.W, R.H); gl.uniform2f(u.uScroll, cam.x, cam.y); if (u.uTime) gl.uniform1f(u.uTime, env.time); gl.uniform3f(u.uA, ...env.back[0]); gl.uniform3f(u.uB, ...env.back[1]); gl.uniform3f(u.uC, ...env.back[2]); gl.uniform1i(u.uKind, env.kind || 0); gl.bindVertexArray(post); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); calls++; }
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
    let pr = terrainSetup(); const z = cam.zoom || 1, hw = R.W / 2 / z, hh = R.H / 2 / z; let shown = 0;
    const full = spaces.some((q) => q.cover >= 1);
    for (const c of chunks) { const b = c.box; if (full || !c.n || b[2] < cam.x - hw || b[0] > cam.x + hw || b[3] < cam.y - hh || b[1] > cam.y + hh) continue; gl.bindVertexArray(c.vao); gl.drawArrays(gl.TRIANGLES, 0, c.n); calls++; tris += c.n / 3; shown++; }
    drawBoxes(pr);
    pr = progs.box; common(pr); gl.uniform4f(pr.u.uFlat, 0, 0, 0, 0); for (const [s, l] of solid) { l.forEach(pushSprite); if (textures.has(s)) flush(pr, s); spr.n = 0; }
    pr = progs.sprite; common(pr); gl.uniform4f(pr.u.uFlat, 0, 0, 0, 0);
    if (early) {
      if (!full) for (const [s, l] of early) { l.forEach(pushSprite); if (textures.has(s)) flush(pr, s); spr.n = 0; }
      const { p, u } = progs.space; gl.useProgram(p); gl.bindVertexArray(post); gl.depthFunc(gl.ALWAYS); gl.uniform2f(u.uSize, R.W, R.H); gl.uniform1f(u.uTime, env.time);
      for (const q of spaces) { gl.uniform2f(u.uC, (screenX(q.x, q.y) - cam.x) * z + R.W / 2, R.H / 2 - (screenY(q.x, q.y, q.z) - cam.y) * z); gl.uniform1f(u.uCover, q.cover); gl.uniform1f(u.uPow, q.power || 0); gl.uniform1i(u.uKind, q.kind); gl.uniform3fv(u.uPal, q.pal.flat()); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); calls++; tris += 2; }
      gl.depthFunc(gl.LEQUAL); gl.useProgram(pr.p);
    }
    for (const [s, l] of opaque) { l.forEach(pushSprite); if (textures.has(s)) flush(pr, s); spr.n = 0; }
    gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE); gl.depthMask(false);
    if (sil) { gl.depthFunc(gl.GREATER); gl.uniform4f(pr.u.uFlat, ...GREATER); pushSprite(sil); if (textures.has(sil[0])) flush(pr, sil[0]); spr.n = 0; gl.uniform4f(pr.u.uFlat, 0, 0, 0, 0); gl.depthFunc(gl.LEQUAL); }
    if (liquids.length) { common(progs.liquid); liq.n = 0; for (const [x, y, Z, w, d, k, a, b] of liquids) put(liq, [x, y, Z, 0, w, d, 0, 0, k, a, b, 0]); gl.bindVertexArray(liq.vao); gl.bindBuffer(gl.ARRAY_BUFFER, liq.buf); gl.bufferData(gl.ARRAY_BUFFER, liq.data.subarray(0, liq.n * 12), gl.DYNAMIC_DRAW); gl.depthMask(true); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, liq.n); gl.depthMask(false); calls++; }
    flats(ground); flats(clearFlat);
    if (alphaBoxes.length) { pr = terrainSetup(); alphaBoxes.sort((a, b) => a[0] + a[1] + a[2] - b[0] - b[1] - b[2]); for (const b of alphaBoxes) pushBox(...b); drawBoxes(pr); }
    pr = progs.sprite; common(pr); gl.uniform4f(pr.u.uFlat, 0, 0, 0, 0);
    for (let i = 0; i < clear.length; i++) { const it = clear[i], nx = clear[i + 1]; pushSprite(it); if (!nx || nx[0] !== it[0] || !!nx[5].add !== !!it[5].add) { if (it[5].add) gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE, gl.ONE, gl.ONE); if (textures.has(it[0])) flush(pr, it[0]); spr.n = 0; if (it[5].add) gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE); } }
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE, gl.ONE, gl.ONE); flats(addFlat); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE);
    if (texts.length) { gl.disable(gl.DEPTH_TEST); common(pr); gl.uniform4f(pr.u.uFlat, 0, 0, 0, 0); let sheet = null; for (const [str, x, y, zz, o] of texts) { const G = o.font; sheet = G.sheet; const k = o.scale || 1; let w = 0; for (const c of str) w += (G.width(c) + 1) * k; let X = -w / 2; for (const c of str) { const n = G.index(c); if (c !== " " && n >= 0) { const f = [n * G.cell, 0, G.cell - 1, G.h, 0, 0]; pushSprite([sheet, f, x, y, zz, { ox: X, oy: o.oy || 0, scale: k, tint: o.color, alpha: o.alpha ?? 1, glow: 1 }]); } X += (G.width(c) + 1) * k; } } if (sheet) flush(pr, sheet); }
    gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(post);
    if (mrt) { const { p, u } = progs.blur; gl.useProgram(p); gl.activeTexture(gl.TEXTURE0); gl.uniform1i(u.uTex, 0); gl.viewport(0, 0, fbo.bw, fbo.bh); for (let i = 0; i < 2; i++) { const s = 1 + i * 1.4; gl.bindFramebuffer(gl.FRAMEBUFFER, fbo.f1); gl.bindTexture(gl.TEXTURE_2D, i ? fbo.b2 : fbo.glow); gl.uniform2f(u.uStep, s / fbo.bw, 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo.f2); gl.bindTexture(gl.TEXTURE_2D, fbo.b1); gl.uniform2f(u.uStep, 0, s / fbo.bh); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); calls += 2; } }
    { const { p, u } = progs.post; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); gl.useProgram(p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, fbo.col); gl.uniform1i(u.uTex, 0); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, mrt ? fbo.b2 : fbo.col); gl.uniform1i(u.uBloom, 1); gl.uniform2f(u.uSize, R.W, R.H); gl.uniform1f(u.uBloomK, mrt ? q.bloom : 0); gl.uniform1f(u.uGlitch, fx.glitch || 0); gl.uniform1f(u.uTime, env.time); gl.uniform1f(u.uFade, fx.fade || 0); gl.uniform1f(u.uVig, fx.vignette ?? 0.55); gl.uniform4f(u.uTintCol, ...(fx.tint || [0, 0, 0, 0])); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); calls++; }
    R.stats = { calls, tris: Math.round(tris), chunks: shown };
  };
  return R;
}
